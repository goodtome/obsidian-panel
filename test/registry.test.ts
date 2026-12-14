import { test } from "node:test";
import assert from "node:assert/strict";

import { getSpec, registerSpec, searchSpecs, selectProp } from "../src/model/registry.ts";
import type { ComponentSpec } from "../src/model/registry.ts";

/**
 * A throwaway type, registered here rather than in `specs.test.ts` so it cannot
 * turn up in the built-in list. Node's test runner gives each file its own
 * process, so this registry is the file's alone.
 */
function countingSpec(type: string): { spec: ComponentSpec; reads: () => number } {
	let reads = 0;
	const spec: ComponentSpec = {
		type,
		label: "Counting",
		icon: "test-tube",
		container: false,
		createDefaults() {
			reads += 1;
			return { size: "small", gap: 4 };
		},
		fields: [
			{
				type: "select",
				key: "size",
				label: "大小",
				options: [
					{ value: "small", label: "小" },
					{ value: "large", label: "大" },
				],
			},
			{ type: "number", key: "gap", label: "间距" },
		],
	};
	return { spec, reads: () => reads };
}

test("a select prop is still read against its own declaration", () => {
	const { spec } = countingSpec("countingA");
	registerSpec(spec);

	assert.equal(selectProp("countingA", "size", { size: "large" }), "large");
	assert.equal(selectProp("countingA", "size", { size: "nonsense" }), "small");
	assert.equal(selectProp("countingA", "size", {}), "small");
});

test("the declaration is read once per key, not once per call", () => {
	const { spec, reads } = countingSpec("countingB");
	registerSpec(spec);

	// One read warms it; the point is that the next twenty cost nothing.
	selectProp("countingB", "size", {});
	const before = reads();
	for (let i = 0; i < 20; i += 1) selectProp("countingB", "size", { size: "large" });

	assert.equal(reads(), before, "no defaults rebuilt and no fields rescanned");
});

test("registering a spec drops what was read before it", () => {
	const first = countingSpec("countingC");
	registerSpec(first.spec);
	selectProp("countingC", "size", {});

	const before = first.reads();
	// A new type is the only way a spec arrives, so it is the only thing that can
	// make an earlier read stale.
	registerSpec(countingSpec("countingD").spec);
	assert.equal(selectProp("countingC", "size", { size: "large" }), "large");
	assert.equal(first.reads(), before + 1, "the read was taken again");
});

test("a key that is not a select still warns on every call", () => {
	const { spec } = countingSpec("countingE");
	registerSpec(spec);

	const warnings: string[] = [];
	const original = console.warn;
	console.warn = (...args: unknown[]) => void warnings.push(args.join(" "));
	try {
		// `gap` is a number: reading it as a select means a renamed key, which is
		// worth saying every time rather than caching the silence.
		assert.equal(selectProp("countingE", "gap", { gap: 4 }), "");
		assert.equal(selectProp("countingE", "gap", { gap: 4 }), "");
		assert.equal(selectProp("countingE", "nothingLikeIt", {}), "");
	} finally {
		console.warn = original;
	}

	assert.equal(warnings.length, 3);
	assert.match(warnings[0], /countingE\.gap is not a select field/);
	assert.equal(getSpec("countingE")?.type, "countingE");
});

test("searchSpecs matches label, type and description", () => {
	const specs: ComponentSpec[] = [
		{
			type: "reference",
			label: "引用面板",
			icon: "panel-top",
			container: false,
			description: "嵌另一个面板",
			createDefaults: () => ({}),
			fields: [],
		},
		{
			type: "count",
			label: "计数",
			icon: "hash",
			container: false,
			createDefaults: () => ({}),
			fields: [],
		},
	];

	assert.deepEqual(
		searchSpecs("引用", specs).map((spec) => spec.type),
		["reference"],
	);
	assert.deepEqual(
		searchSpecs("REFERENCE", specs).map((spec) => spec.type),
		["reference"],
		"matching is case-insensitive",
	);
	assert.deepEqual(
		searchSpecs("另一个", specs).map((spec) => spec.type),
		["reference"],
		"the description is searched too",
	);
	assert.deepEqual(
		searchSpecs("fdsa", specs).map((spec) => spec.type),
		[],
	);
});

test("searchSpecs with an empty query returns everything in registry order", () => {
	const specs = [countingSpec("countingF").spec, countingSpec("countingG").spec];
	assert.deepEqual(
		searchSpecs("", specs).map((spec) => spec.type),
		["countingF", "countingG"],
	);
	assert.deepEqual(
		searchSpecs("   ", specs).map((spec) => spec.type),
		["countingF", "countingG"],
	);
});
