import assert from "node:assert/strict";
import test from "node:test";

import {
	COUNTDOWN_MODES,
	COUNTDOWN_UNITS,
	countdownIntervalMs,
	readCountdown,
} from "../src/model/countdown.ts";

const NOON = new Date(2026, 10, 4, 12, 0, 0);

test("a countdown reports the days left, by calendar day", () => {
	const target = new Date(2026, 10, 16, 9, 0, 0);
	assert.deepEqual(readCountdown("down", "day", target, NOON), {
		value: 12,
		unitLabel: "天",
		caption: "还剩",
		expired: false,
	});
});

test("a deadline later today is zero days away, not one", () => {
	// Rounding milliseconds would call this either 0 or 1 depending on the hour.
	const target = new Date(2026, 10, 4, 23, 0, 0);
	assert.equal(readCountdown("down", "day", target, NOON).value, 0);
	assert.equal(readCountdown("down", "day", target, NOON).expired, false);
});

test("a missed deadline counts up instead of going negative", () => {
	const target = new Date(2026, 10, 1, 9, 0, 0);
	const read = readCountdown("down", "day", target, NOON);
	assert.equal(read.value, 3);
	assert.equal(read.caption, "已过去");
	assert.equal(read.expired, true);
});

test("a stopwatch counts up from its start", () => {
	const start = new Date(2026, 9, 5);
	const read = readCountdown("up", "day", start, NOON);
	assert.equal(read.value, 30);
	assert.equal(read.caption, "已过去");
	assert.equal(read.expired, false, "a stopwatch never expires");
});

test("a stopwatch whose start is still ahead says how far", () => {
	const start = new Date(2026, 10, 10);
	const read = readCountdown("up", "day", start, NOON);
	assert.equal(read.value, 6);
	assert.equal(read.caption, "还有");
});

test("hours and minutes truncate rather than round", () => {
	const deadline = new Date(2026, 10, 4, 12, 30, 0);
	assert.equal(readCountdown("down", "hour", deadline, NOON).value, 0, "half an hour is 0 小时");
	assert.equal(readCountdown("down", "minute", deadline, NOON).value, 30);

	const passed = new Date(2026, 10, 4, 11, 30, 0);
	const read = readCountdown("down", "minute", passed, NOON);
	assert.equal(read.value, 30, "a negative difference must not round away from zero");
	assert.equal(read.caption, "已过去");
});

test("an unknown unit or mode falls back rather than producing nonsense", () => {
	const target = new Date(2026, 10, 16);
	const read = readCountdown("sideways", "fortnight", target, NOON);
	assert.equal(read.unitLabel, "天", "an unknown unit reads as days");
	assert.equal(read.caption, "还剩");
});

test("the declared lists are what the spec offers", () => {
	assert.deepEqual(COUNTDOWN_MODES, ["down", "up"]);
	assert.deepEqual(COUNTDOWN_UNITS, ["day", "hour", "minute"]);
});

test("the tick rate matches the unit it is counting", () => {
	assert.equal(countdownIntervalMs("minute"), 1_000);
	assert.equal(countdownIntervalMs("hour"), 30_000);
	assert.equal(countdownIntervalMs("day"), 60_000);
	assert.equal(countdownIntervalMs("nonsense"), 60_000);
});
