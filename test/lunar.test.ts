import assert from "node:assert/strict";
import test from "node:test";

import { lunarCellLabel, lunarDate, lunarDayName } from "../src/model/lunar.ts";

test("lunarDayName spells the day the way a lunar date is read", () => {
	assert.equal(lunarDayName(1), "初一");
	assert.equal(lunarDayName(10), "初十");
	assert.equal(lunarDayName(11), "十一");
	assert.equal(lunarDayName(19), "十九");
	assert.equal(lunarDayName(20), "二十");
	assert.equal(lunarDayName(21), "廿一");
	assert.equal(lunarDayName(29), "廿九");
	assert.equal(lunarDayName(30), "三十");
	// A lunar month has 29 or 30 days; anything else is a bug upstream, not a
	// day to invent a name for.
	assert.equal(lunarDayName(0), "");
	assert.equal(lunarDayName(31), "");
});

test("lunarDate converts a date the platform knows", () => {
	// 2026-02-17 is the first day of 丙午年.
	assert.equal(lunarDate(new Date(2026, 1, 17, 12)), "正月初一");
	// 2025 has a leap sixth month, and it is written with 闰 in front.
	assert.equal(lunarDate(new Date(2025, 6, 25, 12)), "闰六月初一");
	assert.equal(lunarDate(new Date(2026, 10, 5, 12)), "九月廿七");
});

test("a calendar cell names the month on the first day and the day otherwise", () => {
	// Two characters either way, so the line still fits under a day number.
	assert.equal(lunarCellLabel(new Date(2026, 10, 5, 12)), "廿七");
	assert.equal(lunarCellLabel(new Date(2026, 1, 17, 12)), "正月");
	assert.equal(lunarCellLabel(new Date(2025, 6, 25, 12)), "闰六月");
});
