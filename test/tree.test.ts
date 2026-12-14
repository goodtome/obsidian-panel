import { test } from "node:test";
import assert from "node:assert/strict";

import type { PanelNode } from "../src/format/schema.ts";
import {
	duplicateNode,
	findNode,
	findParent,
	insertChild,
	isDescendant,
	moveNode,
	moveWithinParent,
	nextNodeId,
	removeNode,
	updateProps,
	walk,
} from "../src/model/tree.ts";

function node(id: string, type: string, children?: PanelNode[]): PanelNode {
	return { id, type, props: {}, ...(children ? { children } : {}) };
}

/**  root
 *   ├── a
 *   │   ├── a1
 *   │   └── a2
 *   └── b
 */
function sample(): PanelNode {
	return node("n1", "stack", [
		node("n2", "stack", [node("n3", "markdown"), node("n4", "clock")]),
		node("n5", "card"),
	]);
}

const ids = (n: PanelNode): string[] => {
	const out: string[] = [];
	walk(n, (item) => out.push(item.id));
	return out;
};

test("walk visits depth-first, root first, with parents", () => {
	const seen: Array<[string, string | null]> = [];
	walk(sample(), (n, parent) => seen.push([n.id, parent?.id ?? null]));
	assert.deepEqual(seen, [
		["n1", null],
		["n2", "n1"],
		["n3", "n2"],
		["n4", "n2"],
		["n5", "n1"],
	]);
});

test("findNode and findParent locate nested nodes", () => {
	const root = sample();
	assert.equal(findNode(root, "n4")?.type, "clock");
	assert.equal(findParent(root, "n4")?.id, "n2");
	assert.equal(findParent(root, "n1"), null);
	assert.equal(findNode(root, "nope"), null);
});

test("isDescendant does not count a node as its own descendant", () => {
	const root = sample();
	assert.equal(isDescendant(root, "n2", "n4"), true);
	assert.equal(isDescendant(root, "n1", "n5"), true);
	assert.equal(isDescendant(root, "n2", "n2"), false);
	assert.equal(isDescendant(root, "n2", "n5"), false);
});

test("nextNodeId skips past hand-written ids", () => {
	assert.equal(nextNodeId(sample()), "n6");
	assert.equal(nextNodeId(node("hero", "card")), "n1");
	assert.equal(nextNodeId(node("n1", "stack", [node("n99", "card")])), "n100");
});

test("updateProps merges instead of replacing, and shares untouched branches", () => {
	const root = sample();
	const next = updateProps(root, "n4", { size: 200 });

	assert.deepEqual(findNode(next, "n4")?.props, { size: 200 });
	assert.notEqual(next, root);
	// The `b` subtree was not on the path, so it must keep its identity.
	assert.equal(findNode(next, "n5"), findNode(root, "n5"));
	assert.deepEqual(findNode(root, "n4")?.props, {}, "original must be untouched");
});

test("updateProps on a missing id returns the same tree", () => {
	const root = sample();
	assert.equal(updateProps(root, "nope", { a: 1 }), root);
});

test("insertChild honours the index and defaults to appending", () => {
	const root = sample();
	assert.deepEqual(ids(insertChild(root, "n2", node("n9", "card"), 0)), [
		"n1",
		"n2",
		"n9",
		"n3",
		"n4",
		"n5",
	]);
	assert.deepEqual(ids(insertChild(root, "n2", node("n9", "card"))), [
		"n1",
		"n2",
		"n3",
		"n4",
		"n9",
		"n5",
	]);
});

test("insertChild clamps an out-of-range index", () => {
	assert.deepEqual(
		ids(insertChild(sample(), "n2", node("n9", "card"), 99)),
		["n1", "n2", "n3", "n4", "n9", "n5"],
	);
});

test("insertChild gives a childless node its children array", () => {
	const next = insertChild(node("n1", "card"), "n1", node("n2", "markdown"));
	assert.deepEqual(ids(next), ["n1", "n2"]);
});

test("removeNode deletes a subtree but never the root", () => {
	const root = sample();
	assert.deepEqual(ids(removeNode(root, "n2")), ["n1", "n5"]);
	assert.equal(removeNode(root, "n1"), root);
	assert.equal(removeNode(root, "nope"), root);
});

test("moveWithinParent swaps siblings and stops at the edges", () => {
	const root = sample();
	assert.deepEqual(ids(moveWithinParent(root, "n5", -1)), ["n1", "n5", "n2", "n3", "n4"]);
	assert.deepEqual(ids(moveWithinParent(root, "n2", 1)), ["n1", "n5", "n2", "n3", "n4"]);
	assert.equal(moveWithinParent(root, "n2", -1), root, "already first");
	assert.equal(moveWithinParent(root, "n5", 1), root, "already last");
	assert.equal(moveWithinParent(root, "n1", 1), root, "root has no siblings");
});

test("moveNode reparents a node", () => {
	const next = moveNode(sample(), "n5", "n2", 1);
	assert.deepEqual(ids(next), ["n1", "n2", "n3", "n5", "n4"]);
});

test("moveNode adjusts the drop index when reordering within one parent", () => {
	const root = sample();
	// Move `n2` (index 0) to the end of the same parent. The caller reports the
	// index against the pre-move list, where the end is 2.
	assert.deepEqual(ids(moveNode(root, "n2", "n1", 2)), ["n1", "n5", "n2", "n3", "n4"]);
});

test("moveNode refuses to drop a node inside its own subtree", () => {
	const root = sample();
	assert.equal(moveNode(root, "n2", "n3", 0), root);
	assert.equal(moveNode(root, "n2", "n2", 0), root);
});

test("moveNode refuses to move the root", () => {
	const root = sample();
	assert.equal(moveNode(root, "n1", "n2", 0), root);
});

test("duplicateNode deep-copies with fresh ids, right after the original", () => {
	const result = duplicateNode(sample(), "n2");
	assert.ok(result);
	assert.deepEqual(ids(result.root), ["n1", "n2", "n3", "n4", "n6", "n7", "n8", "n5"]);
	assert.equal(result.newId, "n6");
});

test("duplicateNode copies props rather than sharing them", () => {
	const root = node("n1", "stack", [{ id: "n2", type: "card", props: { title: "hi" } }]);
	const result = duplicateNode(root, "n2");
	assert.ok(result);

	const original = findNode(result.root, "n2");
	const copy = findNode(result.root, result.newId);
	assert.notEqual(copy, original);
	assert.notEqual(copy?.props, original?.props);
	assert.deepEqual(copy?.props, { title: "hi" });
});

test("duplicateNode refuses the root", () => {
	assert.equal(duplicateNode(sample(), "n1"), null);
});
