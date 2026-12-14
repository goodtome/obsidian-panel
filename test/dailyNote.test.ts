import assert from "node:assert/strict";
import test from "node:test";

import {
	DEFAULT_DAY_NAME_FORMAT,
	DEFAULT_QUICK_NAME_FORMAT,
	dailyNoteTarget,
	expandDayTokens,
} from "../src/model/dailyNote.ts";

/** A Wednesday, so nothing here accidentally depends on today. */
const DAY = new Date(2026, 10, 4);

test("a quick note's default name is unique to the second", () => {
	// A day-precision default would make the second press of a "新建笔记" button
	// land on the note the first press made.
	assert.equal(
		expandDayTokens(DEFAULT_QUICK_NAME_FORMAT, new Date(2026, 10, 4, 9, 5, 7)),
		"20261104-090507",
	);
	assert.notEqual(DEFAULT_QUICK_NAME_FORMAT, DEFAULT_DAY_NAME_FORMAT);
});

test("expandDayTokens fills in the date", () => {
	assert.equal(expandDayTokens("{YYYY}{MM}{DD}", DAY), "20261104");
	assert.equal(expandDayTokens("{YYYY}-{MM}-{DD}", DAY), "2026-11-04");
	assert.equal(expandDayTokens("{YYYY}/{MM}", DAY), "2026/11");
});

test("expandDayTokens pads a single-digit month and day", () => {
	assert.equal(expandDayTokens("{MM}-{DD}", new Date(2026, 0, 9)), "01-09");
	assert.equal(expandDayTokens("{YYYY}{MM}{DD}", new Date(2026, 0, 9)), "20260109");
});

test("expandDayTokens replaces every occurrence", () => {
	assert.equal(expandDayTokens("{YYYY}/{YYYY}{MM}{DD}", DAY), "2026/20261104");
});

test("expandDayTokens leaves anything it does not define alone", () => {
	// A moment-style string is the mistake this syntax exists to avoid: it comes
	// out untouched rather than half-rewritten into a plausible wrong date.
	assert.equal(expandDayTokens("YYYY-MM-DD", DAY), "YYYY-MM-DD");
	assert.equal(expandDayTokens("{YY}{MMMM}{hh}", DAY), "{YY}{MMMM}{hh}");
	assert.equal(expandDayTokens("日复盘/{YYYY} 年", DAY), "日复盘/2026 年");
});

test("the clock tokens fill in the time, so a name can be unique to the second", () => {
	const moment = new Date(2026, 10, 4, 9, 5, 7);
	assert.equal(expandDayTokens("{HH}{mm}{ss}", moment), "090507");
	assert.equal(expandDayTokens("{YYYY}{MM}{DD}-{HH}{mm}{ss}", moment), "20261104-090507");
	// A midnight date, what the calendar passes, expands them to zero.
	assert.equal(expandDayTokens("{HH}:{mm}", DAY), "00:00");
});

test("the default name format is the vault's own daily-note convention", () => {
	assert.equal(expandDayTokens(DEFAULT_DAY_NAME_FORMAT, DAY), "20261104");
});

test("dailyNoteTarget joins a folder and a name", () => {
	assert.deepEqual(dailyNoteTarget("日复盘/2026", "20261104"), {
		folder: "日复盘/2026",
		name: "20261104",
		path: "日复盘/2026/20261104.md",
	});
});

test("dailyNoteTarget cleans the slashes a folder field tends to collect", () => {
	const expected = {
		folder: "日复盘/2026",
		name: "20261104",
		path: "日复盘/2026/20261104.md",
	};
	assert.deepEqual(dailyNoteTarget("  /日复盘/2026/  ", "20261104"), expected);
	assert.deepEqual(dailyNoteTarget("日复盘//2026", "20261104"), expected);
});

test("an empty folder means the vault root", () => {
	assert.deepEqual(dailyNoteTarget("   ", "20261104"), {
		folder: "",
		name: "20261104",
		path: "20261104.md",
	});
});

test("a name that already ends in .md does not become .md.md", () => {
	const target = dailyNoteTarget("日复盘", "20261104.md");
	assert.equal(target.name, "20261104");
	assert.equal(target.path, "日复盘/20261104.md");
});

test("an empty name cannot produce a nameless file", () => {
	assert.equal(dailyNoteTarget("日复盘", "   ").name, "未命名");
	assert.equal(dailyNoteTarget("日复盘", "").path, "日复盘/未命名.md");
});
