import assert from "node:assert/strict";
import test from "node:test";

import {
	dayKey,
	dayLabel,
	leadingDateKey,
	markDays,
	markScopes,
	markedCount,
	monthGrid,
	shiftMonth,
	weekdayLabels,
} from "../src/model/calendar.ts";

const NO_MARKS: ReadonlyMap<string, readonly string[]> = new Map();

test("leadingDateKey reads the date a filename starts with", () => {
	assert.equal(leadingDateKey("20261027.md"), "20261027");
	assert.equal(leadingDateKey("2026-11-03_每日计划复盘.md"), "20261103");
	assert.equal(leadingDateKey("2026_11_03"), "20261103");
	assert.equal(leadingDateKey("2026.11.03 周报.md"), "20261103");
});

test("leadingDateKey does not mistake a number for a date", () => {
	// Six digits then an underscore is a licence file, not the 30th of October.
	assert.equal(leadingDateKey("261030_1044125641@qq.com_components_license.md"), null);
	assert.equal(leadingDateKey("202611031.md"), null, "a seventh digit is not a day");
	assert.equal(leadingDateKey("今日景德镇-.md"), null);
	assert.equal(leadingDateKey(""), null);
});

test("dayKey pads to a fixed width so keys compare as strings", () => {
	assert.equal(dayKey(2026, 10, 3), "20261103");
	assert.equal(dayKey(2026, 0, 9), "20260109");
});

test("markDays marks only the notes under the chosen folder", () => {
	const paths = [
		"400-项目笔记/430-复盘项目/日复盘/20261027.md",
		"400-项目笔记/430-复盘项目/日复盘/2026/20261102.md",
		"400-项目笔记/430-复盘项目/日复盘归档/20261028.md",
		"400-项目笔记/440-工作汇报/2026-09-14 -- 2026-09-20-工作汇报.md",
		"261030_1044125641@qq.com_components_license.md",
	];
	const marks = markDays(paths, "400-项目笔记/430-复盘项目/日复盘");

	assert.deepEqual([...marks.keys()].sort(), ["20261027", "20261102"]);
	assert.equal(
		marks.has("20261028"),
		false,
		"a folder whose name starts with the scope's is not inside it",
	);
	assert.equal(marks.has("20260914"), false, "a weekly report is not a daily note");
	assert.equal(marks.has("20261030"), false, "and neither is the licence key");
});

test("markDays counts subfolders, because daily notes get filed by year", () => {
	const marks = markDays(["日复盘/2026/20261102.md"], "日复盘");
	assert.deepEqual(marks.get("20261102"), ["日复盘/2026/20261102.md"]);
});

test("markDays tolerates a trailing slash and surrounding space", () => {
	const paths = ["日复盘/20261102.md"];
	assert.deepEqual(markDays(paths, " 日复盘/ ").get("20261102"), paths);
});

test("markDays reads several folders, so an archive counts too", () => {
	const marks = markDays(
		["日复盘/2026/20261102.md", "归档/日复盘/2024-01-13_每日计划复盘.md"],
		"日复盘, 归档/日复盘",
	);
	assert.deepEqual([...marks.keys()].sort(), ["20240113", "20261102"]);
});

test("a newline separates folders as well as a comma", () => {
	const marks = markDays(["归档/日复盘/2024-01-13_每日计划复盘.md"], "日复盘\n归档/日复盘");
	assert.deepEqual([...marks.keys()], ["20240113"]);
	assert.equal(
		markDays(["归档/日复盘旧/20240113.md"], "归档/日复盘").size,
		0,
		"the boundary rule holds for every folder in the list",
	);
});

test("a path inside two overlapping scopes is marked once", () => {
	const marks = markDays(["A/B/20261102.md"], "A, A/B");
	assert.deepEqual(marks.get("20261102"), ["A/B/20261102.md"]);
});

test("an empty folder marks nothing rather than the whole vault", () => {
	// The vault has hundreds of dated filenames that are not daily notes; a
	// calendar that counted them would look broken.
	assert.equal(markDays(["日复盘/20261102.md", "2026-10-29.md"], "").size, 0);
	assert.equal(markDays(["日复盘/20261102.md"], "   ").size, 0);
});

test("markDays orders each day's notes the same way every time", () => {
	const marks = markDays(
		["日复盘/20261102-b.md", "日复盘/20261102-a.md"],
		"日复盘",
	);
	assert.deepEqual(marks.get("20261102"), [
		"日复盘/20261102-a.md",
		"日复盘/20261102-b.md",
	]);
});

test("monthGrid gives every week exactly seven cells", () => {
	const weeks = monthGrid(2026, 10, "monday", NO_MARKS);
	for (const week of weeks) assert.equal(week.length, 7);
	assert.equal(weeks.flat().length % 7, 0);
});

test("monthGrid pads the first week so the columns line up under the headings", () => {
	// November 2026 starts on a Sunday: six blanks when the week starts Monday,
	// none when it starts Sunday.
	const monday = monthGrid(2026, 10, "monday", NO_MARKS).flat();
	const sunday = monthGrid(2026, 10, "sunday", NO_MARKS).flat();

	assert.equal(monday.slice(0, 6).every((cell) => cell.day === null), true);
	assert.equal(monday[6].day, 1);
	assert.equal(sunday[0].day, 1);
	assert.equal(sunday[7].day, 8, "a Sunday-first grid puts the 1st in column one");
});

test("monthGrid holds as many rows as the month needs", () => {
	// February 2026 starts on a Sunday and has 28 days: four rows exactly,
	// so it must not be padded out to six.
	assert.equal(monthGrid(2026, 1, "sunday", NO_MARKS).length, 4);
	assert.equal(monthGrid(2026, 1, "monday", NO_MARKS).length, 5);
});

test("monthGrid numbers the days in order and marks the right ones", () => {
	const marks = new Map([["20261102", ["日复盘/2026/20261102.md"]]]);
	const cells = monthGrid(2026, 10, "monday", marks).flat();
	const days = cells.filter((cell) => cell.day !== null);

	assert.deepEqual(
		days.map((cell) => cell.day),
		Array.from({ length: 30 }, (_, index) => index + 1),
	);
	assert.deepEqual(days[1].notes, ["日复盘/2026/20261102.md"]);
	assert.deepEqual(days[0].notes, [], "the 1st has no note");
	assert.equal(
		cells.filter((cell) => cell.notes.length > 0).length,
		1,
		"a mark from another month would be a bug",
	);
});

test("monthGrid marks a day of another month only by its own key", () => {
	// Same day number, different month: the grid asks for its own keys.
	const marks = new Map([["20261002", ["日复盘/20261002.md"]]]);
	const cells = monthGrid(2026, 10, "monday", marks).flat();
	assert.equal(cells.some((cell) => cell.notes.length > 0), false);
});

test("weekdayLabels rotates with the chosen first day", () => {
	assert.deepEqual(weekdayLabels("monday"), ["一", "二", "三", "四", "五", "六", "日"]);
	assert.deepEqual(weekdayLabels("sunday"), ["日", "一", "二", "三", "四", "五", "六"]);
});

test("markedCount counts days, not notes", () => {
	const marks = new Map([
		["20261102", ["日复盘/2026/20261102.md", "日复盘/2026/20261102-补.md"]],
		["20261103", ["日复盘/2026/20261103.md"]],
	]);
	assert.equal(markedCount(monthGrid(2026, 10, "monday", marks)), 2);
	assert.equal(markedCount(monthGrid(2026, 10, "monday", NO_MARKS)), 0);
});

test("shiftMonth carries into the year in both directions", () => {
	assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
	assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
	assert.deepEqual(shiftMonth(2026, 5, 12), { year: 2027, month: 5 });
	assert.deepEqual(shiftMonth(2026, 5, -12), { year: 2025, month: 5 });
	assert.deepEqual(shiftMonth(2026, 10, 0), { year: 2026, month: 10 });
});

test("markScopes splits on the separators a person actually types", () => {
	assert.deepEqual(markScopes("日复盘, 归档\n旧日记"), ["日复盘", "归档", "旧日记"]);
	assert.deepEqual(markScopes("日复盘，归档；旧日记"), ["日复盘", "归档", "旧日记"]);
	assert.deepEqual(markScopes("  日复盘/  "), ["日复盘"]);
	assert.deepEqual(markScopes(""), []);
	assert.deepEqual(markScopes(" , ; "), []);
});

test("markScopes keeps the order, because the first one is where a note is made", () => {
	assert.equal(markScopes("400-项目笔记/430-复盘项目/日复盘, 900-resource/980-归档文件/归档_复盘项目/日复盘")[0], "400-项目笔记/430-复盘项目/日复盘");
});

test("dayLabel pads a date for showing, unlike dayKey", () => {
	assert.equal(dayLabel(2026, 10, 4), "2026-11-04");
	assert.equal(dayLabel(2026, 0, 31), "2026-01-31");
	assert.equal(dayKey(2026, 10, 4), "20261104");
});
