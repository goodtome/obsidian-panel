import assert from "node:assert/strict";
import test from "node:test";

import {
	ACTION_KINDS,
	PROPERTY_KINDS,
	actionIsUsable,
	applyPropertyWrite,
	describePropertyWrite,
	planPropertyWrite,
} from "../src/model/clickAction.ts";

test("an action is usable only when the fields it needs are filled in", () => {
	assert.equal(actionIsUsable({}), false, "a node with no action is not clickable");
	assert.equal(actionIsUsable({ linkKind: "none", linkTarget: "x" }), false);

	assert.equal(actionIsUsable({ linkKind: "file", linkTarget: "日复盘/20261104.md" }), true);
	assert.equal(actionIsUsable({ linkKind: "url", linkTarget: "https://example.com" }), true);
	assert.equal(actionIsUsable({ linkKind: "file", linkTarget: "   " }), false, "spaces are not a path");
	assert.equal(actionIsUsable({ linkKind: "file" }), false);
});

test("a command action needs an id, not a target", () => {
	assert.equal(actionIsUsable({ linkKind: "command", commandId: "app:open-settings" }), true);
	assert.equal(actionIsUsable({ linkKind: "command", commandId: "  " }), false);
	assert.equal(
		actionIsUsable({ linkKind: "command", linkTarget: "app:open-settings" }),
		false,
		"the target field belongs to another action",
	);
});

test("a property action needs a name but may leave the file empty", () => {
	// An empty file means "the note I am looking at", which is the usual case.
	assert.equal(actionIsUsable({ linkKind: "property", propertyName: "status" }), true);
	assert.equal(actionIsUsable({ linkKind: "property", propertyFile: "a.md" }), false);
	assert.equal(actionIsUsable({ linkKind: "property", propertyName: " " }), false);
});

test("a create action works with every field empty", () => {
	// The folder falls back to the vault root, the name to a timestamp, the
	// template to none, so the action is usable the moment it is chosen.
	assert.equal(actionIsUsable({ linkKind: "create" }), true);
	assert.equal(
		actionIsUsable({ linkKind: "create", createFolder: "收集", createTemplate: "模板/随手记.md" }),
		true,
	);
});

test("every action kind is declared, so a new one cannot silently be dead", () => {
	// The inspector's dropdown is built from this list; a kind missing from it
	// could be written by hand into a .panel and never be selectable again.
	assert.deepEqual(ACTION_KINDS, [
		"none",
		"file",
		"search",
		"url",
		"command",
		"property",
		"create",
	]);
	assert.deepEqual(PROPERTY_KINDS, ["text", "number", "checkbox", "toggle"]);
});

test("a text value is written exactly as typed", () => {
	const plan = planPropertyWrite("text", " 已完成 ");
	assert.deepEqual(plan, { ok: true, write: { kind: "value", value: " 已完成 " } });
});

test("a number is written as a number, not as the string it was typed as", () => {
	const plan = planPropertyWrite("number", "42");
	assert.equal(plan.ok, true);
	assert.equal(plan.ok && plan.write.kind, "value");
	assert.strictEqual(plan.ok && plan.write.kind === "value" ? plan.write.value : null, 42);
});

test("a number that will not parse is refused with a sentence", () => {
	const blank = planPropertyWrite("number", "   ");
	assert.deepEqual(blank, { ok: false, message: "这个属性的值还没填" });

	const text = planPropertyWrite("number", "很多");
	assert.equal(text.ok, false);
	assert.match((text as { message: string }).message, /不是数字/);

	// Number("") is 0 and Number("12abc") is NaN: neither should slip through.
	assert.equal(planPropertyWrite("number", "12abc").ok, false);
});

test("a checkbox sets true, and a toggle carries no value", () => {
	assert.deepEqual(planPropertyWrite("checkbox", "随便写什么都不影响"), {
		ok: true,
		write: { kind: "value", value: true },
	});
	assert.deepEqual(planPropertyWrite("toggle", ""), { ok: true, write: { kind: "toggle" } });
});

test("toggle flips whatever the property holds now", () => {
	assert.equal(applyPropertyWrite({ kind: "toggle" }, false), true);
	assert.equal(applyPropertyWrite({ kind: "toggle" }, true), false);
	assert.equal(applyPropertyWrite({ kind: "toggle" }, undefined), true, "missing reads as not-done");
	assert.equal(applyPropertyWrite({ kind: "toggle" }, "true"), true, "a string is not the boolean");
});

test("a value write replaces the old value outright", () => {
	assert.equal(applyPropertyWrite({ kind: "value", value: "new" }, "old"), "new");
	assert.equal(applyPropertyWrite({ kind: "value", value: 0 }, 5), 0);
	assert.equal(applyPropertyWrite({ kind: "value", value: true }, false), true);
});

test("describePropertyWrite names the value, and says nothing for a toggle", () => {
	assert.equal(describePropertyWrite({ kind: "value", value: "已完成" }), "已完成");
	assert.equal(describePropertyWrite({ kind: "value", value: 3 }), "3");
	assert.equal(describePropertyWrite({ kind: "value", value: true }), "是");
	assert.equal(describePropertyWrite({ kind: "value", value: false }), "否");
	assert.equal(describePropertyWrite({ kind: "toggle" }), null);
});
