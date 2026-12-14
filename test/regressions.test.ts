import { test } from "node:test";
import assert from "node:assert/strict";

import { buildChart } from "../src/model/chart.ts";
import { daysBetween, startOfDay } from "../src/model/dates.ts";

/** Run `body` with the process clock in another timezone, then put it back. */
function inTimezone(zone: string, body: () => void): void {
	const previous = process.env.TZ;
	process.env.TZ = zone;
	try {
		body();
	} finally {
		if (previous === undefined) delete process.env.TZ;
		else process.env.TZ = previous;
	}
}

test("daysBetween ignores the hour gained when daylight saving ends", () => {
	inTimezone("America/New_York", () => {
		const from = startOfDay(new Date(2025, 10, 1));
		const to = startOfDay(new Date(2025, 10, 3));
		assert.equal(daysBetween(from, to), 2);
	});
});

test("daysBetween ignores the hour lost when daylight saving starts", () => {
	inTimezone("America/New_York", () => {
		const from = startOfDay(new Date(2025, 2, 8));
		const to = startOfDay(new Date(2025, 2, 10));
		assert.equal(daysBetween(from, to), 2);
	});
});

test("daysBetween still rounds a part day up across a switch", () => {
	inTimezone("America/New_York", () => {
		const from = startOfDay(new Date(2025, 10, 1));
		const to = new Date(2025, 10, 3, 12);
		assert.equal(daysBetween(from, to), 3);
	});
});

type Note = Parameters<typeof buildChart>[0][number];

function note(path: string, time = 1): Note {
	const slash = path.lastIndexOf("/");
	const folder = slash < 0 ? "" : path.slice(0, slash);
	const basename = path.slice(slash + 1).replace(/\.md$/, "");
	return { path, folder, basename, ctime: time, mtime: time, tags: [] } as Note;
}

function byFolder(notes: Note[], target: string): Map<string, number> {
	const rows = buildChart(notes, {
		source: "folder",
		target,
		groupBy: "folder",
		top: 8,
		now: new Date(2026, 11, 14),
	} as Parameters<typeof buildChart>[1]);
	return new Map(rows.map((row) => [row.label, row.value]));
}

test("chart groups by subfolder under each of several source folders", () => {
	const result = byFolder([note("A/2026/a.md"), note("B/2026/b.md"), note("B/x.md")], "A, B");
	assert.equal(result.get("2026"), 2);
	assert.equal(result.has("A"), false);
	assert.equal(result.has("B"), false);
	assert.equal(result.size, 2);
});

test("chart merges same-named subfolders of a current and an archive folder", () => {
	const result = byFolder(
		[note("日记/2025/a.md"), note("归档/日记/2025/b.md"), note("日记/2026/c.md")],
		"日记, 归档/日记",
	);
	assert.equal(result.get("2025"), 2);
	assert.equal(result.get("2026"), 1);
	assert.equal(result.has("归档"), false);
});

test("chart strips the deepest matching folder when one sits inside another", () => {
	const result = byFolder([note("A/sub/x.md"), note("A/sub/2026/y.md")], "A, A/sub");
	assert.equal(result.get("2026"), 1);
	assert.equal(result.has("sub"), false);
});

test("chart still handles a single folder with a trailing slash", () => {
	const result = byFolder([note("A/2026/a.md"), note("A/b.md")], "A/");
	assert.equal(result.get("2026"), 1);
	assert.equal(result.size, 2);
});
