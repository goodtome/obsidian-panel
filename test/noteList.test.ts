import assert from "node:assert/strict";
import test from "node:test";

import { folderLabel, selectNotes, timelineOrder } from "../src/model/noteList.ts";
import type { ListedNote } from "../src/model/noteList.ts";

function note(
	path: string,
	options: { ctime?: number; mtime?: number; tags?: string[] } = {},
): ListedNote {
	const slash = path.lastIndexOf("/");
	const name = path.slice(slash + 1).replace(/\.md$/, "");
	return {
		path,
		folder: slash > 0 ? path.slice(0, slash) : "",
		ctime: options.ctime ?? 0,
		mtime: options.mtime ?? options.ctime ?? 0,
		tags: options.tags ?? [],
		basename: name,
	};
}

const NOTES = [
	note("项目/b.md", { ctime: 20, tags: ["#项目"] }),
	note("项目/a.md", { ctime: 10, tags: ["#项目/进行中"] }),
	note("归档/c.md", { ctime: 30, tags: ["#归档"] }),
	note("d.md", { ctime: 40 }),
];

const base = { source: "all", target: "", sort: "name", limit: 10 } as const;

test("the whole vault, ordered by name", () => {
	assert.deepEqual(
		selectNotes(NOTES, base).map((item) => item.basename),
		["a", "b", "c", "d"],
	);
});

test("a folder is scoped the same way a count scopes it, and empty means nothing", () => {
	assert.deepEqual(
		selectNotes(NOTES, { ...base, source: "folder", target: "项目" }).map((item) => item.basename),
		["a", "b"],
	);
	assert.deepEqual(selectNotes(NOTES, { ...base, source: "folder", target: "" }), []);
	// A folder that shares a prefix is not the folder.
	assert.equal(selectNotes(NOTES, { ...base, source: "folder", target: "项" }).length, 0);
});

test("a tag includes its sub-tags", () => {
	assert.deepEqual(
		selectNotes(NOTES, { ...base, source: "tag", target: "项目" })
			.map((item) => item.basename)
			.sort(),
		["a", "b"],
	);
});

test("sorting by creation and by modification, newest first", () => {
	const created = selectNotes(NOTES, { ...base, sort: "created" }).map((item) => item.basename);
	assert.deepEqual(created, ["d", "c", "b", "a"]);

	const touched = [
		note("old.md", { ctime: 1, mtime: 50 }),
		note("new.md", { ctime: 60, mtime: 2 }),
	];
	assert.deepEqual(
		selectNotes(touched, { ...base, sort: "modified" }).map((item) => item.basename),
		["old", "new"],
	);
});

test("a name sort is by name, not by folder", () => {
	const spread = [note("z/a.md"), note("a/z.md")];
	assert.deepEqual(
		selectNotes(spread, { ...base, sort: "name" }).map((item) => item.basename),
		["a", "z"],
	);
});

test("the limit cuts the list and nothing else", () => {
	assert.equal(selectNotes(NOTES, { ...base, limit: 2 }).length, 2);
});

test("a timeline puts the newest first and keeps undated notes by their last write", () => {
	const dates = new Map([["项目/b.md", 900], ["项目/a.md", null]]);
	const order = timelineOrder(
		NOTES,
		{ source: "all", target: "", limit: 10 },
		(item) => dates.get(item.path) ?? null,
	);
	// b has a date of 900; a has none and falls back to mtime 10; the rest keep
	// their mtime order, so d (40) and c (30) sit between them.
	assert.deepEqual(
		order.map((item) => item.basename),
		["b", "d", "c", "a"],
	);
});

test("a timeline is scoped like the list it shares a scope with", () => {
	assert.deepEqual(
		timelineOrder(NOTES, { source: "folder", target: "项目", limit: 10 }, () => null)
			.map((item) => item.basename),
		["b", "a"],
	);
});

test("a timeline's limit is applied after ordering", () => {
	assert.deepEqual(
		timelineOrder(NOTES, { source: "all", target: "", limit: 2 }, () => null)
			.map((item) => item.basename),
		["d", "c"],
	);
});

test("the root folder has a label instead of an empty string", () => {
	assert.equal(folderLabel(note("d.md")), "根目录");
	assert.equal(folderLabel(note("项目/a.md")), "项目");
});
