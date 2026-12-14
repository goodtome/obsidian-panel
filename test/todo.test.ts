import assert from "node:assert/strict";
import test from "node:test";

import {
	findTaskLine,
	insertTodo,
	parseTodoLines,
	todoSummary,
	toggleLine,
	visibleTodos,
} from "../src/model/todo.ts";

const split = (text: string) => text.split("\n");

test("parseTodoLines reads both list markers and both box states", () => {
	const items = parseTodoLines("a.md", [
		"- [ ] 写周报",
		"- [x] 更新代码",
		"* [X] 复盘",
		"1. [ ] 交报销",
		"2) [ ] 订机票",
	]);
	assert.deepEqual(
		items.map((item) => [item.text, item.done]),
		[
			["写周报", false],
			["更新代码", true],
			["复盘", true],
			["交报销", false],
			["订机票", false],
		],
	);
	assert.deepEqual(items.map((item) => item.line), [0, 1, 2, 3, 4]);
});

test("parseTodoLines keeps the indentation so nesting survives", () => {
	const [item] = parseTodoLines("a.md", ["    - [ ] 今天初三办年酒"]);
	assert.equal(item.indent, "    ");
	assert.equal(item.text, "今天初三办年酒");
});

test("a bullet without a box is not a task", () => {
	assert.deepEqual(parseTodoLines("a.md", ["- 今日重点任务", "- [x] 有框"]).map((i) => i.text), [
		"有框",
	]);
});

test("an empty box is dropped rather than drawn as a blank row", () => {
	// The templates in this vault leave a bare `- [ ]` behind.
	assert.deepEqual(parseTodoLines("a.md", ["- [ ]", "- [ ] ", "- [ ] 真的"]).map((i) => i.text), [
		"真的",
	]);
});

test("a box inside a fenced block is an example, not a task", () => {
	const text = [
		"- [ ] 真任务",
		"```md",
		"- [ ] 这是示例",
		"```",
		"- [ ] 另一个真任务",
		"~~~",
		"- [ ] 波浪线里也是示例",
		"~~~",
	].join("\n");
	assert.deepEqual(parseTodoLines("a.md", split(text)).map((i) => i.text), [
		"真任务",
		"另一个真任务",
	]);
});

test("a CRLF note parses the same as an LF one", () => {
	const items = parseTodoLines("a.md", ["- [ ] 写周报\r", "- [x] 更新代码\r"]);
	assert.deepEqual(items.map((i) => i.text), ["写周报", "更新代码"]);
	assert.equal(items[0].done, false);
	assert.equal(items[1].done, true);
});

test("toggleLine flips the box and leaves the rest of the line alone", () => {
	assert.equal(toggleLine("- [ ] 写周报"), "- [x] 写周报");
	assert.equal(toggleLine("- [x] 写周报"), "- [ ] 写周报");
	assert.equal(toggleLine("  * [X] 复盘"), "  * [ ] 复盘");
	assert.equal(toggleLine("1. [ ] 交报销"), "1. [x] 交报销");
	assert.equal(toggleLine("- 今日重点任务"), null);
	assert.equal(toggleLine("普通一行"), null);
});

test("toggleLine leaves a bracketed word in the task text alone", () => {
	assert.equal(toggleLine("- [ ] 看 [文档] 第 3 节"), "- [x] 看 [文档] 第 3 节");
});

test("findTaskLine trusts the number only while it still holds that task", () => {
	const now = ["# 今天", "", "- [ ] 写周报", "- [ ] 更新代码"];
	assert.equal(findTaskLine(now, 2, "写周报", false), 2);

	// A line was added above since the render that drew the list.
	assert.equal(findTaskLine(now, 2, "更新代码", false), 3);

	// The task was ticked somewhere else: the state is part of the identity, so
	// the click does not tick it back by mistake.
	assert.equal(findTaskLine(now, 3, "更新代码", true), -1);

	// The task was deleted.
	assert.equal(findTaskLine(now, 2, "已经没有了", false), -1);
});

test("insertTodo puts a task at the end of the named section", () => {
	// The shape of this vault's daily template: a decorated heading, a placeholder
	// bullet, and blank lines before the next section.
	const before = [
		"---",
		"tags: [复盘]",
		"---",
		"## 1 ***任务记录***",
		"- 今日重点任务",
		"    ",
		"  ",
		"",
		"## 2 阅读笔记",
		"- 不算任务",
	];

	const after = insertTodo(before, "写周报", "任务记录");
	assert.equal(after[5], "- [ ] 写周报", "right under the section's last line");
	assert.equal(after.length, before.length + 1);
	assert.equal(after[after.length - 1], "- 不算任务", "the next section is untouched");
});

test("insertTodo falls back to the last task, then to the end of the note", () => {
	const withTasks = ["- [ ] 旧的", "", "结尾"];
	assert.deepEqual(insertTodo(withTasks, "新的", ""), ["- [ ] 旧的", "- [ ] 新的", "", "结尾"]);

	const withoutTasks = ["# 标题", "正文"];
	assert.deepEqual(insertTodo(withoutTasks, "新的", "找不到的章节"), ["# 标题", "正文", "- [ ] 新的"]);
});

test("insertTodo takes the indentation of the task it lands beside", () => {
	const nested = ["## 任务记录", "    - [ ] 子项"];
	assert.equal(insertTodo(nested, "另一个子项", "任务记录")[2], "    - [ ] 另一个子项");
});

test("insertTodo keeps a CRLF note's line endings", () => {
	const crlf = ["# 今天\r", "- [ ] 旧的\r"];
	const after = insertTodo(crlf, "新的", "");
	assert.equal(after[2], "- [ ] 新的\r");
	assert.equal(after.join("\n"), "# 今天\r\n- [ ] 旧的\r\n- [ ] 新的\r");
});

test("insertTodo writes nothing for an empty name", () => {
	const before = ["# 今天"];
	assert.deepEqual(insertTodo(before, "   ", ""), before);
});

test("todoSummary counts the whole scope, not just the rows on screen", () => {
	const items = parseTodoLines("a.md", ["- [x] 一", "- [ ] 二", "- [x] 三"]);
	assert.deepEqual(todoSummary(items), { done: 2, total: 3, open: 1 });
});

test("visibleTodos hides what is done only when asked, and cuts to the limit", () => {
	const items = parseTodoLines("a.md", ["- [x] 一", "- [ ] 二", "- [x] 三", "- [ ] 四"]);

	assert.deepEqual(visibleTodos(items, true, 10).map((i) => i.text), ["一", "二", "三", "四"]);
	assert.deepEqual(visibleTodos(items, false, 10).map((i) => i.text), ["二", "四"]);
	assert.deepEqual(visibleTodos(items, true, 2).map((i) => i.text), ["一", "二"]);
	assert.equal(visibleTodos(items, true, 0).length, 1, "a limit of zero still shows something");
});
