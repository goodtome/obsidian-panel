import { test } from "node:test";
import assert from "node:assert/strict";

import { asBoolean, asEnum, asNumber, asString, clamp } from "../src/model/props.ts";

test("asString accepts only strings", () => {
	assert.equal(asString("hi"), "hi");
	assert.equal(asString(""), "");
	assert.equal(asString(12), "");
	assert.equal(asString(null), "");
	assert.equal(asString(undefined, "fallback"), "fallback");
});

test("asNumber rejects strings and non-finite numbers", () => {
	assert.equal(asNumber(12, 0), 12);
	assert.equal(asNumber(0, 5), 0);
	assert.equal(asNumber(-3.5, 0), -3.5);
	assert.equal(asNumber("12", 7), 7, "a quoted number is not a number");
	assert.equal(asNumber(Number.NaN, 7), 7);
	assert.equal(asNumber(Number.POSITIVE_INFINITY, 7), 7);
	assert.equal(asNumber(null, 7), 7);
});

test("asBoolean accepts only booleans", () => {
	assert.equal(asBoolean(true), true);
	assert.equal(asBoolean(false, true), false);
	assert.equal(asBoolean("true", false), false);
	assert.equal(asBoolean(1, false), false);
});

test("asEnum falls back for values outside the allowed set", () => {
	const allowed = ["bar", "ring"] as const;
	assert.equal(asEnum("ring", allowed, "bar"), "ring");
	assert.equal(asEnum("pie", allowed, "bar"), "bar");
	assert.equal(asEnum(undefined, allowed, "bar"), "bar");
	assert.equal(asEnum(7, allowed, "bar"), "bar");
});

test("clamp bounds a value on both sides", () => {
	assert.equal(clamp(5, 0, 10), 5);
	assert.equal(clamp(-5, 0, 10), 0);
	assert.equal(clamp(50, 0, 10), 10);
});
