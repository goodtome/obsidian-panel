import assert from "node:assert/strict";
import test from "node:test";

import { formValues, parseFormFields } from "../src/model/form.ts";

test("a field line is key, type and label, with both optional after the key", () => {
	assert.deepEqual(parseFormFields("标题 | 文本 | 这一栏的标题"), [
		{ key: "标题", kind: "text", label: "这一栏的标题" },
	]);
	assert.deepEqual(parseFormFields("标题"), [{ key: "标题", kind: "text", label: "标题" }]);
	assert.deepEqual(parseFormFields("标题 | 我自己的标签"), [
		{ key: "标题", kind: "text", label: "我自己的标签" },
	]);
});

test("the type can be written in Chinese", () => {
	assert.deepEqual(
		parseFormFields("备注 | 多行\n数量 | 数字\n完成 | 勾选\n日期 | 日期").map((field) => field.kind),
		["textarea", "number", "toggle", "date"],
	);
});

test("a field line may use the full-width bar, and blank lines are ignored", () => {
	assert.deepEqual(parseFormFields("\n名称｜文本\n\n"), [{ key: "名称", kind: "text", label: "名称" }]);
});

test("a repeated key is kept once", () => {
	assert.deepEqual(parseFormFields("a\nb\na").map((field) => field.key), ["a", "b"]);
});

const FIELDS = parseFormFields("标题 | 文本\n备注 | 多行\n数量 | 数字\n完成 | 勾选\n日期 | 日期");

test("empty text boxes write nothing, so a half-filled form does not blank a note", () => {
	const result = formValues(FIELDS, { 标题: " ", 备注: "", 数量: "", 完成: false, 日期: "" });
	assert.equal(result.ok, true);
	assert.deepEqual(result.ok && result.values, { 完成: false });
});

test("a number is written as a number, and a word is refused", () => {
	const good = formValues(FIELDS, { 数量: "3" });
	assert.deepEqual(good.ok && good.values, { 数量: 3, 完成: false });

	const decimal = formValues(FIELDS, { 数量: "-1.5" });
	assert.deepEqual(decimal.ok && decimal.values, { 数量: -1.5, 完成: false });

	for (const bad of ["三个", "3 个", "0x10", "1e3", "Infinity"]) {
		const refused = formValues(FIELDS, { 数量: bad });
		assert.equal(refused.ok, false, `"${bad}" should have been refused`);
	}
});

test("a date must be a real calendar day", () => {
	assert.deepEqual(formValues(FIELDS, { 日期: "2026-11-04" }), {
		ok: true,
		// The checkbox always has an answer, so it is written even when untouched.
		values: { 完成: false, 日期: "2026-11-04" },
	});
	for (const bad of ["2026-02-30", "2026-13-01", "26-11-04", "2026/11/04"]) {
		assert.equal(formValues(FIELDS, { 日期: bad }).ok, false, `"${bad}" should have been refused`);
	}
});

test("a validation failure names the field, so the reader knows which box to fix", () => {
	const refused = formValues(FIELDS, { 数量: "很多" });
	assert.equal(refused.ok === false && refused.message.includes("数量"), true);
});
