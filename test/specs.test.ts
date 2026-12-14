import { test } from "node:test";
import assert from "node:assert/strict";

import { visibleFields } from "../src/model/fields.ts";
import {
	allSpecs,
	defaultProps,
	getSpec,
	selectProp,
	withDefaults,
} from "../src/model/registry.ts";
import { CHART_GROUPINGS, CHART_KINDS, CHART_SOURCES } from "../src/model/chart.ts";
import "../src/model/specs.ts";

test("the built-in types are registered under unique, non-empty ids", () => {
	const types = allSpecs().map((spec) => spec.type);
	assert.ok(types.length > 0);
	assert.equal(new Set(types).size, types.length);
	for (const type of types) assert.ok(type.length > 0 && type === type.trim());
});

test("stack is the only container, so the tree has one nesting rule", () => {
	assert.deepEqual(
		allSpecs()
			.filter((spec) => spec.container)
			.map((spec) => spec.type),
		["stack"],
	);
});

test("every spec carries the metadata the picker and inspector need", () => {
	for (const spec of allSpecs()) {
		assert.ok(spec.label.length > 0, `${spec.type} needs a label`);
		assert.ok(spec.icon.length > 0, `${spec.type} needs an icon`);
		assert.ok(spec.fields.length > 0, `${spec.type} needs at least one field`);
		for (const field of spec.fields) {
			assert.ok(field.label.length > 0, `${spec.type}.${field.key} needs a label`);
			assert.ok(field.key.length > 0, `${spec.type} has a field with no key`);
		}
	}
});

test("every declared field has a default, so a fresh node is fully editable", () => {
	for (const spec of allSpecs()) {
		const defaults = spec.createDefaults();
		for (const field of spec.fields) {
			assert.ok(
				field.key in defaults,
				`${spec.type}.${field.key} has no default in createDefaults()`,
			);
		}
	}
});

test("every select default is one of that select's options", () => {
	for (const spec of allSpecs()) {
		const defaults = spec.createDefaults();
		for (const field of spec.fields) {
			if (field.type !== "select") continue;
			const values = field.options.map((option) => option.value);
			assert.equal(
				new Set(values).size,
				values.length,
				`${spec.type}.${field.key} has duplicate option values`,
			);
			assert.ok(
				values.includes(defaults[field.key] as string),
				`${spec.type}.${field.key} default "${defaults[field.key]}" is not an option`,
			);
		}
	}
});

test("selectProp accepts exactly what its own spec declares", () => {
	// The point of reading select props through the registry: a renderer cannot
	// reject a value the inspector offers, nor accept one it does not.
	for (const spec of allSpecs()) {
		for (const field of spec.fields) {
			if (field.type !== "select") continue;
			for (const option of field.options) {
				assert.equal(
					selectProp(spec.type, field.key, { [field.key]: option.value }),
					option.value,
					`${spec.type}.${field.key} rejected its own option "${option.value}"`,
				);
			}
		}
	}
});

test("selectProp falls back to the spec's default, not to a node's own idea", () => {
	for (const spec of allSpecs()) {
		const defaults = spec.createDefaults();
		for (const field of spec.fields) {
			if (field.type !== "select") continue;
			for (const value of [undefined, null, 7, "nonsense", ""]) {
				assert.equal(
					selectProp(spec.type, field.key, { [field.key]: value }),
					defaults[field.key],
					`${spec.type}.${field.key} did not fall back to its default for ${String(value)}`,
				);
			}
		}
	}
});

test("selectProp says so when a renderer asks for a key no select declares", () => {
	const warnings: string[] = [];
	const original = console.warn;
	console.warn = (...args: unknown[]) => void warnings.push(args.join(" "));
	try {
		// `gap` is a number field: reading it as a select means a renamed key.
		assert.equal(selectProp("stack", "gap", { gap: 4 }), "");
		assert.equal(selectProp("noSuchType", "layout", {}), "");
	} finally {
		console.warn = original;
	}
	assert.equal(warnings.length, 2);
	assert.match(warnings[0], /stack\.gap is not a select field/);
});

test("the chart spec's options are the model's value lists", () => {
	// The renderer casts the strings it reads back to `ChartSource` and friends,
	// which is only sound while these agree. Adding a grouping to the model
	// without adding it to the spec (or the other way round) fails here.
	const chart = getSpec("chart");
	assert.ok(chart);

	const options = (key: string) => {
		const field = chart.fields.find((candidate) => candidate.key === key);
		assert.ok(field && field.type === "select", `chart.${key} should be a select`);
		return field.options.map((option) => option.value);
	};

	assert.deepEqual(options("source"), [...CHART_SOURCES]);
	assert.deepEqual(options("groupBy"), [...CHART_GROUPINGS]);
	assert.deepEqual(options("chartType"), [...CHART_KINDS]);
});

test("createDefaults returns a fresh object each call", () => {
	const first = defaultProps("stack");
	const second = defaultProps("stack");
	assert.notEqual(first, second);
	first.layout = "tab";
	assert.equal(second.layout, "list");
});

test("defaultProps for an unknown type is an empty bag, not a throw", () => {
	assert.deepEqual(defaultProps("somethingFromTheFuture"), {});
	assert.equal(getSpec("somethingFromTheFuture"), undefined);
});

test("withDefaults fills gaps and keeps unknown keys", () => {
	const merged = withDefaults("stack", { layout: "tab", fromTheFuture: 7 });
	assert.equal(merged.layout, "tab");
	assert.equal(merged.fromTheFuture, 7);
	assert.equal(merged.gap, 12, "undeclared props come from the spec");
});

test("withDefaults does not mutate what it was given", () => {
	const props = { layout: "tab" };
	withDefaults("stack", props);
	assert.deepEqual(props, { layout: "tab" });
});

test("visibleFields hides fields the current props make irrelevant", () => {
	const card = getSpec("card");
	assert.ok(card);

	assert.deepEqual(
		visibleFields(card.fields, card.createDefaults()).map((field) => field.key),
		["title", "icon", "description", "cover", "coverFit", "coverPosition", "linkKind"],
	);
	assert.ok(
		visibleFields(card.fields, { linkKind: "url" }).some((field) => field.key === "linkTarget"),
	);
});

test("count swaps its target field between folder and tag", () => {
	const count = getSpec("count");
	assert.ok(count);

	const folder = visibleFields(count.fields, { source: "folder" }).map((f) => f.key);
	const tag = visibleFields(count.fields, { source: "tag" }).map((f) => f.key);
	const all = visibleFields(count.fields, { source: "all" }).map((f) => f.key);

	assert.deepEqual(folder, ["title", "source", "target", "label", "since", "until"]);
	assert.deepEqual(tag, ["title", "source", "target", "label", "since", "until"]);
	assert.deepEqual(all, ["title", "source", "label", "since", "until"]);
	assert.notEqual(
		visibleFields(count.fields, { source: "folder" })[2].label,
		visibleFields(count.fields, { source: "tag" })[2].label,
	);
});
