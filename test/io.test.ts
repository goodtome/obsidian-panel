import { test } from "node:test";
import assert from "node:assert/strict";

import {
	PanelParseError,
	parsePanel,
	parsePanelSafe,
	serializePanel,
} from "../src/format/io.ts";
import { FORMAT_ID, FORMAT_VERSION } from "../src/format/schema.ts";

const good = {
	format: FORMAT_ID,
	version: FORMAT_VERSION,
	root: {
		id: "n1",
		type: "stack",
		props: { layout: "list" },
		children: [{ id: "n2", type: "markdown", props: { source: "# 你好" } }],
	},
};

test("a well-formed file parses with no warnings", () => {
	const { file, warnings, migratedFrom } = parsePanel(JSON.stringify(good));
	assert.deepEqual(warnings, []);
	assert.equal(migratedFrom, null);
	assert.equal(file.format, FORMAT_ID);
	assert.equal(file.version, FORMAT_VERSION);
	assert.equal(file.root.children?.[0].props.source, "# 你好");
});

test("a panel survives a serialize/parse round-trip unchanged", () => {
	const first = parsePanel(JSON.stringify(good)).file;
	const second = parsePanel(serializePanel(first)).file;
	assert.deepEqual(second, first);
});

test("serializePanel is stable and newline-terminated", () => {
	const file = parsePanel(JSON.stringify(good)).file;
	const text = serializePanel(file);
	assert.ok(text.endsWith("\n"));
	assert.equal(serializePanel(parsePanel(text).file), text);
});

test("invalid JSON is an error, not a silent empty panel", () => {
	assert.throws(() => parsePanel("{ not json"), PanelParseError);
});

test("a non-object top level is rejected", () => {
	assert.throws(() => parsePanel("[1,2,3]"), PanelParseError);
	assert.throws(() => parsePanel('"hello"'), PanelParseError);
	assert.throws(() => parsePanel("null"), PanelParseError);
});

test("a file from another plugin is rejected by its format field", () => {
	assert.throws(() => parsePanel('{"format":"components","root":{}}'), /不是 Panel 文件/);
});

test("a missing root is rejected", () => {
	assert.throws(() => parsePanel('{"format":"panel"}'), /root/);
	assert.throws(() => parsePanel('{"format":"panel","root":{"id":"n1"}}'), /root/);
});

test("a missing format field warns but still opens the file", () => {
	const { file, warnings } = parsePanel('{"root":{"id":"n1","type":"card","props":{}}}');
	assert.equal(file.format, FORMAT_ID);
	assert.ok(warnings.some((w) => w.includes("format")));
});

test("nodes without ids get generated ones", () => {
	const { file, warnings } = parsePanel(
		'{"format":"panel","version":1,"root":{"type":"stack","props":{},"children":[{"type":"card","props":{}}]}}',
	);
	assert.equal(file.root.id, "n1");
	assert.equal(file.root.children?.[0].id, "n2");
	assert.deepEqual(warnings, []);
});

test("duplicate ids are renumbered, keeping the first", () => {
	const { file, warnings } = parsePanel(
		'{"format":"panel","version":1,"root":{"id":"dup","type":"stack","props":{},"children":[{"id":"dup","type":"card","props":{}}]}}',
	);
	assert.equal(file.root.id, "dup");
	assert.notEqual(file.root.children?.[0].id, "dup");
	assert.ok(warnings.some((w) => w.includes("重复")));
});

test("a malformed child is dropped with a warning, the rest survives", () => {
	const { file, warnings } = parsePanel(
		'{"format":"panel","version":1,"root":{"id":"n1","type":"stack","props":{},"children":[{"type":"card","props":{}},42,null,{"nope":true}]}}',
	);
	assert.equal(file.root.children?.length, 1);
	assert.equal(file.root.children?.[0].type, "card");
	assert.equal(warnings.filter((w) => w.includes("丢弃")).length, 3);
});

test("a non-array children field is ignored with a warning", () => {
	const { file, warnings } = parsePanel(
		'{"format":"panel","version":1,"root":{"id":"n1","type":"stack","props":{},"children":"oops"}}',
	);
	assert.equal(file.root.children, undefined);
	assert.ok(warnings.some((w) => w.includes("children")));
});

test("non-object props become an empty object", () => {
	const { file } = parsePanel(
		'{"format":"panel","version":1,"root":{"id":"n1","type":"card","props":[1,2]}}',
	);
	assert.deepEqual(file.root.props, {});
});

test("unknown component types and unknown props are preserved", () => {
	const source = JSON.stringify({
		format: FORMAT_ID,
		version: FORMAT_VERSION,
		root: { id: "n1", type: "somethingFromTheFuture", props: { mystery: 42 } },
	});
	const { file } = parsePanel(source);
	assert.equal(file.root.type, "somethingFromTheFuture");
	assert.deepEqual(file.root.props, { mystery: 42 });
	assert.equal(serializePanel(file), `${JSON.stringify(JSON.parse(source), null, 2)}\n`);
});

test("a missing version is stamped with the current one", () => {
	const { file, warnings } = parsePanel('{"format":"panel","root":{"id":"n1","type":"card","props":{}}}');
	assert.equal(file.version, FORMAT_VERSION);
	assert.ok(warnings.some((w) => w.includes("version")));
});

test("parsePanelSafe reports failure instead of throwing", () => {
	const bad = parsePanelSafe("{");
	assert.equal(bad.ok, false);
	assert.ok(!bad.ok && bad.error.length > 0);

	const ok = parsePanelSafe(JSON.stringify(good));
	assert.equal(ok.ok, true);
	assert.ok(ok.ok && ok.result.file.root.type === "stack");
});
