import assert from "node:assert/strict";
import test from "node:test";

import {
	parseExtensions,
	pickAttachments,
} from "../src/model/attachments.ts";
import type { AttachmentFile } from "../src/model/attachments.ts";

function file(path: string, mtime = 0): AttachmentFile {
	const name = path.split("/").pop() ?? path;
	const dot = name.lastIndexOf(".");
	return {
		path,
		basename: dot > 0 ? name.slice(0, dot) : name,
		ext: dot > 0 ? name.slice(dot + 1).toLowerCase() : "",
		ctime: mtime,
		mtime,
	};
}

const FILES = [
	file("附件/a.png", 10),
	file("附件/b.pdf", 30),
	file("附件/c.PNG", 20),
	file("笔记/一篇.md", 40),
	file("笔记/一个.panel", 50),
	file("附件/旧.doc", 5),
];

test("an extension list is typed the way a person types it", () => {
	assert.deepEqual(parseExtensions("PNG, .jpg，pdf"), ["png", "jpg", "pdf"]);
	assert.deepEqual(parseExtensions("  "), []);
	assert.deepEqual(parseExtensions("png png PNG"), ["png"]);
});

test("an empty extension field shows attachments but not notes or panels", () => {
	const { items, total } = pickAttachments(FILES, {
		folder: "",
		extensions: "",
		sort: "name",
		limit: 50,
	});
	assert.equal(total, 4);
	assert.equal(items.some((item) => item.ext === "md" || item.ext === "panel"), false);
});

test("an extension filter is case-insensitive and ignores the dot", () => {
	const { items } = pickAttachments(FILES, {
		folder: "",
		extensions: ".PNG",
		sort: "name",
		limit: 50,
	});
	assert.deepEqual(
		items.map((item) => item.path),
		["附件/a.png", "附件/c.PNG"],
	);
});

test("a folder scope is a prefix, and a trailing slash changes nothing", () => {
	const inside = pickAttachments(FILES, {
		folder: "附件/",
		extensions: "",
		sort: "name",
		limit: 50,
	});
	assert.equal(inside.total, 4);
	assert.equal(inside.items.every((item) => item.path.startsWith("附件/")), true);

	// A folder that merely shares a prefix is a different folder.
	const other = pickAttachments([file("附件二/x.png")], {
		folder: "附件",
		extensions: "png",
		sort: "name",
		limit: 50,
	});
	assert.equal(other.total, 0);
});

test("sorting orders by name, by date, and never by accident", () => {
	const options = { folder: "", extensions: "png,pdf,doc", limit: 50 } as const;
	const byName = pickAttachments(FILES, { ...options, sort: "name" }).items;
	assert.deepEqual(
		byName.map((item) => item.path),
		["附件/a.png", "附件/b.pdf", "附件/c.PNG", "附件/旧.doc"],
	);

	const byNameDesc = pickAttachments(FILES, { ...options, sort: "nameDesc" }).items;
	assert.deepEqual(
		byNameDesc.map((item) => item.path),
		["附件/旧.doc", "附件/c.PNG", "附件/b.pdf", "附件/a.png"],
	);

	const newest = pickAttachments(FILES, { ...options, sort: "newest" }).items;
	assert.deepEqual(
		newest.map((item) => item.mtime),
		[30, 20, 10, 5],
	);

	const oldest = pickAttachments(FILES, { ...options, sort: "oldest" }).items;
	assert.deepEqual(
		oldest.map((item) => item.mtime),
		[5, 10, 20, 30],
	);
});

test("ties break on the path, so a repaint never reshuffles them", () => {
	const tied = [file("b/x.png", 7), file("a/x.png", 7)];
	const first = pickAttachments(tied, {
		folder: "",
		extensions: "png",
		sort: "newest",
		limit: 10,
	}).items;
	const second = pickAttachments([...tied].reverse(), {
		folder: "",
		extensions: "png",
		sort: "newest",
		limit: 10,
	}).items;
	assert.deepEqual(
		first.map((item) => item.path),
		second.map((item) => item.path),
	);
});

test("the limit cuts the tiles but not the total", () => {
	const { items, total } = pickAttachments(FILES, {
		folder: "",
		extensions: "",
		sort: "name",
		limit: 2,
	});
	assert.equal(items.length, 2);
	assert.equal(total, 4);
});
