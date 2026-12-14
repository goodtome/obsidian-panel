import assert from "node:assert/strict";
import test from "node:test";

import {
	daySeed,
	plainText,
	quoteParagraphs,
	seedHash,
	seedIndex,
} from "../src/model/quote.ts";

const NOTE = `---
tags:
  - 复盘
---

# 今日复盘

今天读完了一章讲注意力的书，结论是分心不是意志力问题，而是环境问题。

## 任务

- 写完日历组件
- 回一封信

| 项目 | 用时 |
|---|---|
| 写作 | 2h |

\`\`\`js
const hidden = "这段代码不是摘录";
\`\`\`

> 引用块里的内容算段落吗？算，但它带结构，宁可不要。

最后一句正文，长度也应该够一段摘录用。
`;

test("only prose survives", () => {
	const quotes = quoteParagraphs(NOTE);
	assert.deepEqual(quotes, [
		"今天读完了一章讲注意力的书，结论是分心不是意志力问题，而是环境问题。",
		"最后一句正文，长度也应该够一段摘录用。",
	]);
});

test("frontmatter, headings, lists, tables and code are not quotes", () => {
	const quotes = quoteParagraphs(NOTE).join("\n");
	for (const noise of ["tags", "今日复盘", "写完日历组件", "项目 | 用时", "hidden", "引用块里的"]) {
		assert.equal(quotes.includes(noise), false, `"${noise}" should have been dropped`);
	}
});

test("a line that is still template syntax is dropped", () => {
	const quotes = quoteParagraphs("这是一段正常的话。\n\n<% tp.date.now() %> 不是。\n\n{{title}} 也不是。");
	assert.deepEqual(quotes, ["这是一段正常的话。"]);
});

test("very short and very long blocks are dropped", () => {
	assert.deepEqual(quoteParagraphs("短\n\n" + "长".repeat(400)), []);
	assert.deepEqual(quoteParagraphs("六个字以上的段落"), ["六个字以上的段落"]);
	// Five characters is a label, not a sentence: it does not clear the bar.
	assert.deepEqual(quoteParagraphs("六个字以上"), []);
});

test("a paragraph split over several lines is joined into one", () => {
	assert.deepEqual(quoteParagraphs("第一行\n第二行接着写"), ["第一行 第二行接着写"]);
});

test("repeated paragraphs appear once", () => {
	assert.deepEqual(quoteParagraphs("同一句话重复两次\n\n同一句话重复两次"), ["同一句话重复两次"]);
});

test("an empty note has nothing to quote", () => {
	assert.deepEqual(quoteParagraphs(""), []);
	assert.deepEqual(quoteParagraphs("---\na: 1\n---\n"), []);
});

test("the same seed always picks the same index", () => {
	const first = seedIndex("2026-11-04", 50);
	assert.equal(seedIndex("2026-11-04", 50), first);
	assert.ok(first >= 0 && first < 50);
});

test("a seed hash is stable and stays a positive 32-bit integer", () => {
	assert.equal(seedHash("2026-11-04"), seedHash("2026-11-04"));
	assert.notEqual(seedHash("2026-11-04"), seedHash("2026-11-05"));
	assert.ok(seedHash("anything") >= 0 && seedHash("anything") <= 0xffffffff);
});

test("an empty list indexes to zero rather than dividing by zero", () => {
	assert.equal(seedIndex("x", 0), 0);
});

test("a numbered list item is a list item in Chinese too", () => {
	// Both "1. " and "1、" are numbering; neither is a paragraph to quote.
	assert.deepEqual(quoteParagraphs("1. 写完日历组件并合并"), []);
	assert.deepEqual(quoteParagraphs("1、模型的封面图会在设置页面里上传"), []);
	assert.deepEqual(quoteParagraphs("2026.11.04 这一天的记录还在正文里"), [
		"2026.11.04 这一天的记录还在正文里",
	]);
});

test("the day seed is the local calendar date", () => {
	assert.equal(daySeed(new Date(2026, 10, 4, 23, 59)), "2026-11-04");
	assert.equal(daySeed(new Date(2026, 0, 9)), "2026-01-09");
});

test("links are shown as their text, because the card renders plain text", () => {
	assert.equal(plainText("见 [[笔记]] 里说的"), "见 笔记 里说的");
	assert.equal(plainText("见 [[笔记|这一篇]] 里说的"), "见 这一篇 里说的");
	assert.equal(plainText("见 [这一篇](note.md) 里说的"), "见 这一篇 里说的");
	assert.equal(plainText("**重点**和 `code` 都去掉标记"), "重点和 code 都去掉标记");
	// Underscores belong to filenames in this vault; they must survive.
	assert.equal(plainText("00_目录索引_闪念笔记 是入口"), "00_目录索引_闪念笔记 是入口");
});

test("a paragraph that is only links is an index entry, not a quote", () => {
	assert.deepEqual(quoteParagraphs("[[00_目录索引_闪念笔记]]"), []);
	assert.deepEqual(quoteParagraphs("[入口](00_目录索引.md)"), []);
	assert.deepEqual(quoteParagraphs("[[a]]、[[b]]、[[c]]"), []);
	// With prose around it, the same link is fine.
	assert.deepEqual(quoteParagraphs("入口在 [[00_目录索引_闪念笔记]] 里，别忘了看。"), [
		"入口在 00_目录索引_闪念笔记 里，别忘了看。",
	]);
});

test("a line that is only tags is not prose", () => {
	assert.deepEqual(quoteParagraphs("#每日复盘 #复盘"), []);
	assert.deepEqual(quoteParagraphs("#工作 #项目/进行中"), []);
	assert.deepEqual(quoteParagraphs("今天做了不少，#复盘 里都写了。"), ["今天做了不少，#复盘 里都写了。"]);
});

test("a paragraph with a bare URL is left out, because notes hold share links", () => {
	// This vault has a note whose share link carries an access key; a random
	// card must not put that on screen.
	assert.deepEqual(
		quoteParagraphs("同步账号：https://link.example.com/#f=x&k=SECRET 这条不算摘录。"),
		[],
	);
	// A markdown link keeps its words, and its target is stripped with the syntax,
	// so nothing secret survives it either.
	assert.deepEqual(quoteParagraphs("[看这个](https://example.com/x) 讲得很清楚。"), [
		"看这个 讲得很清楚。",
	]);
});
