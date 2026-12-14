import { test } from "node:test";
import assert from "node:assert/strict";

import { IMPLEMENTED_TYPES } from "../src/nodes/manifest.ts";
import { allSpecs } from "../src/model/registry.ts";
import "../src/model/specs.ts";

/**
 * The renderer map is checked against `IMPLEMENTED_TYPES` by the compiler; this
 * closes the loop by checking that list against the registry. Together they
 * make "a component type exists but draws nothing" unrepresentable.
 */
test("every registered component type has a renderer, and vice versa", () => {
	const specs = allSpecs()
		.map((spec) => spec.type)
		.sort();
	const implemented = [...IMPLEMENTED_TYPES].sort();
	assert.deepEqual(implemented, specs);
});

test("IMPLEMENTED_TYPES has no duplicates", () => {
	assert.equal(new Set(IMPLEMENTED_TYPES).size, IMPLEMENTED_TYPES.length);
});
