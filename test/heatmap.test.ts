import assert from "node:assert/strict";
import test from "node:test";

import type { HeatmapNote } from "../src/model/heatmap.ts";
import {
	buildHeatmap,
	countByDay,
	heatmapField,
	heatmapLabel,
	heatmapLevel,
	heatmapRange,
	windowDays,
} from "../src/model/heatmap.ts";

function note(path: string, ctime: Date, mtime = ctime, tags: string[] = []): HeatmapNote {
	return {
		path,
		folder: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "",
		ctime: ctime.getTime(),
		mtime: mtime.getTime(),
		tags,
		basename: path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, ""),
	};
}

const ON = (year: number, month: number, day: number, hour = 12) =>
	new Date(year, month - 1, day, hour);

test("heatmapRange ends on the given day and starts on a week boundary", () => {
	const { from, to } = heatmapRange(ON(2026, 11, 4), 14, "monday");
	assert.equal(heatmapLabel(to), "2026-11-04");
	// A Monday, and 14 days of range rounded up to whole weeks.
	assert.equal(from.getDay(), 1);
	assert.equal(heatmapLabel(from), "2026-10-19");
});

test("heatmapRange starts on Sunday when the week does", () => {
	const { from } = heatmapRange(ON(2026, 11, 4), 7, "sunday");
	assert.equal(from.getDay(), 0);
});

test("heatmapRange rounds a short range up to one whole week", () => {
	const { from, to } = heatmapRange(ON(2026, 11, 4), 0, "monday");
	assert.equal(heatmapLabel(to), "2026-11-04");
	assert.equal(heatmapLabel(from), "2026-11-02", "the Monday of that week, not a day past it");
});

test("heatmapLevel keeps a quiet day visible and a busy one at the top", () => {
	assert.equal(heatmapLevel(0, 10), 0);
	assert.equal(heatmapLevel(1, 10), 1);
	assert.equal(heatmapLevel(3, 10), 2);
	assert.equal(heatmapLevel(10, 10), 4);
	assert.equal(heatmapLevel(1, 0), 1, "one note against no maximum is still some");
});

test("countByDay buckets by local day, not by UTC", () => {
	const counts = countByDay(
		[
			note("a.md", ON(2026, 11, 4, 0)),
			note("b.md", ON(2026, 11, 4, 23)),
			note("c.md", ON(2026, 11, 5, 8)),
		],
		"ctime",
	);
	assert.equal(counts.get("20261104"), 2);
	assert.equal(counts.get("20261105"), 1);
});

test("buildHeatmap covers every day in range, including the empty ones", () => {
	const grid = buildHeatmap(
		[note("400-项目笔记/a.md", ON(2026, 11, 2))],
		{ source: "folder", target: "400-项目笔记" },
		// 30 days back from a Wednesday: the start is pulled to a Monday, so the
		// grid is 30 days plus the two that lead into it.
		{ to: ON(2026, 11, 4), days: 30, weekStart: "monday", field: "ctime" },
	);

	assert.equal(grid.days.length, 31, "30 days, plus the one day that leads into the first week");
	assert.equal(grid.weeks.length, 5);
	assert.ok(grid.days.some((day) => day.label === "2026-11-02" && day.count === 1));
	assert.ok(grid.days.some((day) => day.label === "2026-11-03" && day.count === 0));
	assert.equal(grid.total, 1);
	assert.equal(grid.active, 1);
	assert.equal(grid.max, 1);
});

test("buildHeatmap scopes exactly like a count does", () => {
	const notes = [
		note("200-永久笔记/a.md", ON(2026, 11, 2)),
		note("400-项目笔记/b.md", ON(2026, 11, 3)),
		note("400-项目笔记备份/c.md", ON(2026, 11, 3)),
	];
	let grid = buildHeatmap(notes, { source: "folder", target: "400-项目笔记" }, {
		to: ON(2026, 11, 4),
		days: 7,
		weekStart: "monday",
		field: "ctime",
	});
	assert.equal(grid.total, 1, "a folder whose name starts with the scope's is outside it");

	grid = buildHeatmap(notes, { source: "folder", target: "" }, {
		to: ON(2026, 11, 4),
		days: 7,
		weekStart: "monday",
		field: "ctime",
	});
	assert.equal(grid.total, 0, "an empty folder matches nothing, as everywhere else");

	grid = buildHeatmap(notes, { source: "all", target: "" }, {
		to: ON(2026, 11, 4),
		days: 7,
		weekStart: "monday",
		field: "ctime",
	});
	assert.equal(grid.total, 3);
});

test("a note older than the range is left out rather than clamped in", () => {
	const grid = buildHeatmap(
		[note("a.md", ON(2020, 1, 1))],
		{ source: "all", target: "" },
		{ to: ON(2026, 11, 4), days: 7, weekStart: "monday", field: "ctime" },
	);
	assert.equal(grid.total, 0);
	assert.ok(grid.days.every((day) => day.count === 0));
});

test("months are labelled over the column that actually starts them", () => {
	const grid = buildHeatmap([], { source: "all", target: "" }, {
		to: ON(2026, 11, 4),
		days: 120,
		weekStart: "monday",
		field: "ctime",
	});
	assert.ok(grid.months.length >= 3);
	for (const label of grid.months) {
		const week = grid.weeks[label.column];
		const month = Number(label.label.replace("月", "")) - 1;
		assert.equal(week.days[0].date.getMonth(), month, `${label.label} is not over its own month`);
	}
	// Strictly increasing columns, so two labels never overlap.
	for (let i = 1; i < grid.months.length; i += 1) {
		assert.ok(grid.months[i].column > grid.months[i - 1].column);
	}
});

test("the streak counts back from the last day and forgives an empty today", () => {
	const days = ["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"];
	const notes = days
		.filter((day) => day !== "2026-11-04")
		.map((day) => note(`${day}.md`, new Date(`${day}T12:00:00`)));

	const grid = buildHeatmap(notes, { source: "all", target: "" }, {
		to: new Date("2026-11-04T12:00:00"),
		days: 6,
		weekStart: "monday",
		field: "ctime",
	});
	assert.equal(grid.streak, 5, "today with nothing written yet does not end the run");
});

test("a gap before the last day does end the streak", () => {
	const notes = [
		note("a.md", new Date("2026-11-01T12:00:00")),
		note("b.md", new Date("2026-11-02T12:00:00")),
	];
	const grid = buildHeatmap(notes, { source: "all", target: "" }, {
		to: new Date("2026-11-04T12:00:00"),
		days: 6,
		weekStart: "monday",
		field: "ctime",
	});
	assert.equal(grid.streak, 0);
});

test("buildHeatmap can count a different timestamp", () => {
	const notes = [
		note("a.md", new Date("2026-01-01T12:00:00"), new Date("2026-11-03T12:00:00")),
	];
	const byCreate = buildHeatmap(notes, { source: "all", target: "" }, {
		to: new Date("2026-11-04T12:00:00"),
		days: 7,
		weekStart: "monday",
		field: "ctime",
	});
	const byWrite = buildHeatmap(notes, { source: "all", target: "" }, {
		to: new Date("2026-11-04T12:00:00"),
		days: 7,
		weekStart: "monday",
		field: "mtime",
	});
	assert.equal(byCreate.total, 0);
	assert.equal(byWrite.total, 1);
});

test("auto counts the filename's date for a body of work and write days for the vault", () => {
	// A folder or tag is a body of work, and the day it belongs to is the one
	// written on it: imported daily notes share a creation time but keep their
	// names. The whole vault is everything ever imported, where creation time is
	// the import and only the last write is about a person.
	assert.equal(heatmapField("auto", "folder"), "filename");
	assert.equal(heatmapField("auto", "tag"), "filename");
	assert.equal(heatmapField("auto", "all"), "mtime");
	assert.equal(heatmapField("filename", "all"), "filename");
	assert.equal(heatmapField("created", "all"), "ctime");
	assert.equal(heatmapField("modified", "folder"), "mtime");
});

test("a window outside the three offered spans still gives a usable number", () => {
	assert.equal(windowDays("365"), 365);
	assert.equal(windowDays("0"), 182, "a zero-day grid is not a grid");
	assert.equal(windowDays("nonsense"), 182);
	assert.equal(windowDays(90 as unknown as string), 90);
});

test("filename mode reads the day off the name, not off the disk", () => {
	// The import day is the same for all three; the names say otherwise.
	const imported = ON(2025, 9, 10);
	const counts = countByDay(
		[
			note("日复盘/20261027.md", imported),
			note("日复盘/2026-10-28_每日复盘.md", imported),
			note("日复盘/今日景德镇-.md", imported),
		],
		"filename",
	);
	assert.deepEqual([...counts], [["20261027", 1], ["20261028", 1]]);
	assert.equal(counts.get("20250910"), undefined, "the import day is not a day of writing");
});

test("filename mode is what makes a folder of daily notes readable", () => {
	const imported = ON(2025, 9, 10);
	const notes = [
		note("日复盘/20261027.md", imported),
		note("日复盘/20261028.md", imported),
		note("日复盘/20261029.md", imported),
	];
	const options = { to: ON(2026, 11, 4), days: 30, weekStart: "monday" as const };

	const byFile = buildHeatmap(notes, { source: "folder", target: "日复盘" }, {
		...options,
		field: heatmapField("auto", "folder"),
	});
	assert.equal(byFile.active, 3, "three days of writing, in the window");
	assert.equal(byFile.total, 3);
	assert.equal(byFile.streak, 0, "a run that ended a week ago is not the run you are on");

	const byCreate = buildHeatmap(notes, { source: "folder", target: "日复盘" }, {
		...options,
		field: "ctime",
	});
	assert.equal(byCreate.total, 0, "by creation time they are all outside the window");
});
