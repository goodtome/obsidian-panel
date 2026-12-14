import assert from "node:assert/strict";
import test from "node:test";

import type { PanelNode } from "../src/format/schema.ts";
import { MAX_SHARES, isRow, rowBasis, sharesOf } from "../src/model/layout.ts";
import { allSpecs } from "../src/model/registry.ts";
import "../src/model/specs.ts";

function stack(props: Record<string, unknown>, id = "p"): PanelNode {
	return { id, type: "stack", props };
}

const ROW = stack({ layout: "column" });
const LIST = stack({ layout: "list" });

function child(props: Record<string, unknown> = {}, id = "c"): PanelNode {
	return { id, type: "card", props };
}

function row(
	children: PanelNode[],
	props: Record<string, unknown> = { layout: "column" },
): PanelNode {
	return { id: "row", type: "stack", props, children };
}

/** Three children sharing a 12px-gap row equally. */
const THIRDS = row([child({}, "a"), child({}, "b"), child({}, "c")]);

/** Two shares for the middle child, in a row with a hand-set gap. */
const WEIGHTED = row(
	[child({ width: 1 }, "a"), child({ width: 2 }, "b"), child({ width: 2 }, "c")],
	{ layout: "column", gap: 16 },
);

/** `isRow` warns when asked about a type with no layout field; keep it quiet. */
function quietly<T>(run: () => T): T {
	const original = console.warn;
	console.warn = () => {};
	try {
		return run();
	} finally {
		console.warn = original;
	}
}

test("isRow is true only for a parent that lays its children out in a row", () => {
	assert.equal(isRow(ROW), true);
	assert.equal(isRow(LIST), false);
	assert.equal(isRow(stack({ layout: "tab" })), false);
	assert.equal(isRow(stack({})), false, "a stack with no layout is a list");
	assert.equal(isRow(null), false, "the root has no parent to share a row with");
});

test("isRow answers the way the layout draws, typo included", () => {
	// A typo'd layout renders as a vertical list (the spec's default), so it
	// must not be treated as a row here either.
	assert.equal(isRow(stack({ layout: "colum" })), false);
});

test("isRow is false for a parent type that has no layout at all", () => {
	assert.equal(
		quietly(() => isRow({ id: "m", type: "markdown", props: {} })),
		false,
	);
});

test("sharesOf falls back to one share for anything that is not a number", () => {
	assert.equal(sharesOf({}), 1);
	assert.equal(sharesOf({ width: "3" }), 1);
	assert.equal(sharesOf({ width: null }), 1);
	assert.equal(sharesOf({ width: Number.NaN }), 1);
});

test("sharesOf clamps to the slider's range", () => {
	assert.equal(sharesOf({ width: 2 }), 2);
	assert.equal(sharesOf({ width: MAX_SHARES }), MAX_SHARES);
	assert.equal(sharesOf({ width: 99 }), MAX_SHARES);
	assert.equal(sharesOf({ width: 0 }), 1);
	assert.equal(sharesOf({ width: -5 }), 1);
	// Fractional shares are legal CSS, and the slider only ever writes integers.
	assert.equal(sharesOf({ width: 2.5 }), 2.5);
});

test("rowBasis only speaks for a child of a row", () => {
	assert.equal(rowBasis(THIRDS, {}), "calc((100% - 24px) / 3 * 1 - 0.02px)");
	assert.equal(rowBasis(LIST, { width: 3 }), undefined);
	assert.equal(rowBasis(stack({ layout: "tab" }), { width: 3 }), undefined);
	assert.equal(rowBasis(null, { width: 3 }), undefined);
	assert.equal(rowBasis(stack({ layout: "colum" }), { width: 3 }), undefined);
	assert.equal(rowBasis(ROW, { width: 3 }), undefined, "an empty row has no width to divide");
});

test("rowBasis gives a child its slice of the row", () => {
	// The slice is the width minus the gaps, split by the shares on offer;
	// whether it may grow past that is the stylesheet's call.
	assert.equal(
		rowBasis(THIRDS, { width: 2 }),
		"calc((100% - 24px) / 3 * 2 - 0.02px)",
	);
	assert.equal(
		rowBasis(WEIGHTED, { width: 2 }),
		"calc((100% - 32px) / 5 * 2 - 0.02px)",
	);
	assert.equal(
		rowBasis(WEIGHTED, { width: 1 }),
		"calc((100% - 32px) / 5 * 1 - 0.02px)",
	);
});

test("rowBasis falls back to the stack's default gap", () => {
	assert.equal(
		rowBasis(row([child({}, "a"), child({}, "b")], { layout: "column", gap: "wide" }), {}),
		"calc((100% - 12px) / 2 * 1 - 0.02px)",
	);
});

test("rowBasis clamps a hand-edited weight before it reaches CSS", () => {
	// Clamped up to one share, and down to the slider's four.
	assert.equal(
		rowBasis(THIRDS, { width: 0 }),
		"calc((100% - 24px) / 3 * 1 - 0.02px)",
	);
	assert.equal(
		rowBasis(THIRDS, { width: "nonsense" }),
		"calc((100% - 24px) / 3 * 1 - 0.02px)",
	);
	assert.equal(
		rowBasis(row([child({ width: 99 }, "a"), child({}, "b"), child({}, "c")]), {
			width: 99,
		}),
		"calc((100% - 24px) / 6 * 4 - 0.02px)",
	);
	// Fractional shares are legal CSS, and the slider only ever writes integers.
	assert.equal(
		rowBasis(row([child({ width: 2.5 }, "a"), child({}, "b")]), { width: 2.5 }),
		"calc((100% - 12px) / 3.5 * 2.5 - 0.02px)",
	);
});

test("no component spec declares a width field of its own", () => {
	// The width field is added by the inspector for row children. A type that
	// declared its own `width` would collide with it: two controls writing the
	// same key, meaning two different things.
	for (const spec of allSpecs()) {
		assert.ok(
			!spec.fields.some((field) => field.key === "width"),
			`${spec.type} already uses the "width" key`,
		);
	}
});
