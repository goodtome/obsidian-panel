import { test } from "node:test";
import assert from "node:assert/strict";

import {
	daysBetween,
	parseBoundary,
	parseDayKey,
	progressBetween,
	sameDay,
	startOfDay,
	yearRange,
} from "../src/model/dates.ts";

test("parseDayKey reads the shapes notes write dates in", () => {
	const expected = new Date(2026, 10, 4);
	for (const text of ["2026-11-04", "2026/11/4", "2026.11.4", "20261104", " 2026-11-04 "]) {
		assert.deepEqual(parseDayKey(text), expected, text);
	}
	assert.deepEqual(parseDayKey("2026-11-04 09:30"), expected);
	assert.deepEqual(parseDayKey("2026-11-04T09:30:00Z"), expected);
});

test("parseDayKey reads a date as local, not UTC", () => {
	const date = parseDayKey("2026-11-04");
	assert.equal(date?.getFullYear(), 2026);
	assert.equal(date?.getMonth(), 10);
	assert.equal(date?.getDate(), 4);
});

test("parseDayKey refuses impossible days rather than rolling them forward", () => {
	assert.equal(parseDayKey("2026-02-30"), null);
	assert.equal(parseDayKey("2026-13-01"), null);
});

test("parseDayKey refuses long numbers that merely start with a date", () => {
	assert.equal(parseDayKey("20240728232242"), null);
	assert.equal(parseDayKey(""), null);
	assert.equal(parseDayKey("明天"), null);
});

test("parseBoundary reads a zero-padded ISO date", () => {
	const date = parseBoundary("2026-03-09");
	assert.ok(date);
	assert.equal(date.getFullYear(), 2026);
	assert.equal(date.getMonth(), 2);
	assert.equal(date.getDate(), 9);
});

test("parseBoundary tolerates an unpadded ISO date", () => {
	const date = parseBoundary("2026-3-9");
	assert.ok(date);
	assert.equal(date.getMonth(), 2);
	assert.equal(date.getDate(), 9);
});

test("parseBoundary reads 'today' as midnight local time", () => {
	const date = parseBoundary("today");
	assert.ok(date);
	assert.deepEqual(date, startOfDay(new Date()));
});

test("parseBoundary reads the relative year and month boundaries", () => {
	const now = new Date();
	const year = now.getFullYear();

	assert.deepEqual(parseBoundary("startOfYear"), new Date(year, 0, 1));
	assert.equal(parseBoundary("endOfYear")?.getFullYear(), year);
	assert.equal(parseBoundary("endOfYear")?.getMonth(), 11);
	assert.equal(parseBoundary("endOfYear")?.getDate(), 31);
	// The last instant, not midnight: a range ending this year should not read
	// as already over on December 31.
	assert.equal(parseBoundary("endOfYear")?.getHours(), 23);

	assert.deepEqual(parseBoundary("startOfMonth"), new Date(year, now.getMonth(), 1));
	assert.equal(parseBoundary("endOfMonth")?.getMonth(), now.getMonth());
});

test("parseBoundary's relative words ignore case and separators", () => {
	const year = new Date().getFullYear();
	assert.deepEqual(parseBoundary("start_of_year"), new Date(year, 0, 1));
	assert.deepEqual(parseBoundary("StartOfYear"), new Date(year, 0, 1));
});

test("parseBoundary returns null for empty and nonsense input", () => {
	assert.equal(parseBoundary(""), null);
	assert.equal(parseBoundary("   "), null);
	assert.equal(parseBoundary("下周一"), null);
});

test("parseBoundary rejects dates that would roll over", () => {
	assert.equal(parseBoundary("2026-02-30"), null);
	assert.equal(parseBoundary("2026-13-01"), null);
});

test("startOfDay drops the time", () => {
	const date = startOfDay(new Date(2026, 4, 17, 23, 45, 12, 500));
	assert.equal(date.getHours(), 0);
	assert.equal(date.getMinutes(), 0);
	assert.equal(date.getSeconds(), 0);
	assert.equal(date.getDate(), 17);
});

test("sameDay compares calendar days, not instants", () => {
	assert.equal(sameDay(new Date(2026, 4, 17, 0, 0, 1), new Date(2026, 4, 17, 23, 59, 59)), true);
	assert.equal(sameDay(new Date(2026, 4, 17, 12), new Date(2026, 4, 17, 12)), true);
});

test("sameDay separates midnight from the minute before it", () => {
	assert.equal(sameDay(new Date(2026, 4, 17, 23, 59, 59), new Date(2026, 4, 18, 0, 0, 0)), false);
	// Same clock time, different day and month: the date has to be part of it.
	assert.equal(sameDay(new Date(2026, 4, 17, 12), new Date(2026, 5, 17, 12)), false);
	assert.equal(sameDay(new Date(2025, 4, 17, 12), new Date(2026, 4, 17, 12)), false);
});

test("progressBetween reports the fraction elapsed", () => {
	const start = new Date(2026, 0, 1);
	const end = new Date(2026, 0, 11);
	assert.equal(progressBetween(start, end, new Date(2026, 0, 6)), 0.5);
});

test("progressBetween clamps outside the range", () => {
	const start = new Date(2026, 0, 1);
	const end = new Date(2026, 0, 11);
	assert.equal(progressBetween(start, end, new Date(2025, 11, 20)), 0);
	assert.equal(progressBetween(start, end, new Date(2026, 5, 1)), 1);
});

test("progressBetween handles a range that runs backwards", () => {
	const start = new Date(2026, 0, 11);
	const end = new Date(2026, 0, 1);
	assert.equal(progressBetween(start, end, new Date(2025, 11, 20)), 0);
	assert.equal(progressBetween(start, end, new Date(2026, 5, 1)), 1);
});

test("daysBetween counts whole days, rounded up", () => {
	assert.equal(daysBetween(new Date(2026, 0, 1), new Date(2026, 0, 11)), 10);
	assert.equal(daysBetween(new Date(2026, 0, 1), new Date(2026, 0, 1, 12)), 1);
	assert.equal(daysBetween(new Date(2026, 0, 11), new Date(2026, 0, 1)), -10);
});

test("yearRange covers the whole of the given year", () => {
	const { start, end } = yearRange(new Date(2026, 5, 15));
	assert.equal(start.getFullYear(), 2026);
	assert.equal(start.getMonth(), 0);
	assert.equal(start.getDate(), 1);
	assert.equal(end.getFullYear(), 2026);
	assert.equal(end.getMonth(), 11);
	assert.equal(end.getDate(), 31);
	// The last day must still have a fraction of the year left in it, so
	// "days remaining" reads 0 on December 31 rather than 1.
	assert.ok(progressBetween(start, end, new Date(2026, 11, 31, 12)) < 1);
	assert.equal(daysBetween(new Date(2026, 11, 31), end), 1);
});
