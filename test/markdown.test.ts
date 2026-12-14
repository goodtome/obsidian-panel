import assert from "node:assert/strict";
import test from "node:test";

import { stripFrontmatter } from "../src/model/markdown.ts";

test("stripFrontmatter removes a block at the very top", () => {
	assert.equal(stripFrontmatter("---\ntags: [a]\n---\n正文\n"), "正文\n");
	assert.equal(stripFrontmatter("---\ntags: [a]\n---"), "", "a block with nothing after it");
});

test("text without frontmatter is returned unchanged", () => {
	assert.equal(stripFrontmatter("# 标题\n正文"), "# 标题\n正文");
	assert.equal(stripFrontmatter(""), "");
});

test("a horizontal rule further down is not frontmatter", () => {
	// The opening `---` must be the first line; anything else is content.
	const text = "第一段\n\n---\n\n第二段";
	assert.equal(stripFrontmatter(text), text);
});

test("an unclosed block is left alone", () => {
	// Obsidian does not read an unclosed `---` as frontmatter either. It is a
	// horizontal rule followed by a paragraph.
	const text = "---\ntags: [a]\n正文";
	assert.equal(stripFrontmatter(text), text);
});

test("CRLF line endings are handled", () => {
	assert.equal(stripFrontmatter("---\r\ntags: [a]\r\n---\r\n正文"), "正文");
});

test("a leading BOM does not stop the block being recognised", () => {
	assert.equal(stripFrontmatter("\uFEFF---\ntags: [a]\n---\n正文"), "正文");
});

test("a delimiter line with trailing spaces still closes the block", () => {
	assert.equal(stripFrontmatter("---  \ntags: [a]\n---  \n正文"), "正文");
});

test("only the first blank line after the block is dropped", () => {
	assert.equal(stripFrontmatter("---\na: 1\n---\n\n正文"), "正文");
	assert.equal(stripFrontmatter("---\na: 1\n---\n\n\n正文"), "\n正文");
});
