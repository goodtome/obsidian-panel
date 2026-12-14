import assert from "node:assert/strict";
import test from "node:test";

import {
	APPEARANCE_DEFAULTS,
	APPEARANCE_FIELDS,
	MAX_HEIGHT_LIMIT,
	appearanceOf,
} from "../src/model/appearance.ts";
import { allSpecs } from "../src/model/registry.ts";
import "../src/model/specs.ts";

test("appearanceOf leaves a node that says nothing exactly as it was", () => {
	assert.deepEqual(appearanceOf({}), {
		border: "auto",
		shadow: false,
		titleAlign: "auto",
		maxHeight: 0,
	});
});

test("appearanceOf reads what the inspector writes", () => {
	assert.deepEqual(
		appearanceOf({
			border: "off",
			showShadow: true,
			titleAlign: "center",
			maxHeight: 320,
		}),
		{ border: "off", shadow: true, titleAlign: "center", maxHeight: 320 },
	);
});

test("appearanceOf falls back on a hand-edited value", () => {
	assert.equal(appearanceOf({ border: "yes" }).border, "auto");
	assert.equal(appearanceOf({ border: null }).border, "auto");
	assert.equal(appearanceOf({ titleAlign: "middle" }).titleAlign, "auto");
	// A string "true" is not a toggle someone flipped: the inspector writes a
	// boolean, and guessing at anything else would turn a typo into a shadow.
	assert.equal(appearanceOf({ showShadow: "true" }).shadow, false);
	assert.equal(appearanceOf({ maxHeight: "tall" }).maxHeight, 0);
	assert.equal(appearanceOf({ maxHeight: -40 }).maxHeight, 0);
});

test("appearanceOf clamps the height cap to the field's range", () => {
	assert.equal(appearanceOf({ maxHeight: MAX_HEIGHT_LIMIT + 500 }).maxHeight, MAX_HEIGHT_LIMIT);
	assert.equal(appearanceOf({ maxHeight: 320.6 }).maxHeight, 321);
});

test("every appearance field has a default to show before it is set", () => {
	for (const field of APPEARANCE_FIELDS) {
		assert.ok(
			field.key in APPEARANCE_DEFAULTS,
			`${field.key} has no default, so the inspector would start blank`,
		);
	}
});

test("no component spec declares an appearance field of its own", () => {
	// These four are added by the inspector to every node. A type that declared
	// one would show two controls writing the same key, which is exactly the
	// mess `maxHeight` was in on the markdown node before it moved here.
	const keys = new Set(APPEARANCE_FIELDS.map((field) => field.key));
	for (const spec of allSpecs()) {
		for (const field of spec.fields) {
			assert.ok(
				!keys.has(field.key),
				`${spec.type} already uses the "${field.key}" key`,
			);
		}
	}
});
