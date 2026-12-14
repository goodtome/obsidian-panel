import assert from "node:assert/strict";
import test from "node:test";

import { checkinState, parseTasks, planToggle } from "../src/model/checkin.ts";

test("tasks are one per line, blanks dropped, duplicates keep their first place", () => {
	assert.deepEqual(parseTasks("早起\n\n阅读\n早起\n  运动  \n"), ["早起", "阅读", "运动"]);
	assert.deepEqual(parseTasks(""), []);
});

test("a task is done only when its frontmatter value is true", () => {
	const state = checkinState(["早起", "阅读", "运动"], {
		早起: true,
		阅读: false,
		运动: "true",
	});
	assert.deepEqual(state.rows, [
		{ name: "早起", done: true },
		{ name: "阅读", done: false },
		{ name: "运动", done: false },
	]);
	assert.equal(state.done, 1);
	assert.equal(state.total, 3);
});

test("a note without frontmatter shows every task unchecked", () => {
	const state = checkinState(["早起"], null);
	assert.deepEqual(state.rows, [{ name: "早起", done: false }]);
	assert.equal(state.done, 0);
});

test("toggling flips a boolean, starts an absent key, and refuses someone else's value", () => {
	assert.deepEqual(planToggle(true), { ok: true, value: false });
	assert.deepEqual(planToggle(false), { ok: true, value: true });
	assert.deepEqual(planToggle(undefined), { ok: true, value: true });
	assert.deepEqual(planToggle(null), { ok: true, value: true });

	// A task named `tags` must not overwrite a list with `true`.
	const refused = planToggle(["#复盘"]);
	assert.equal(refused.ok, false);
	assert.equal(refused.ok === false && refused.message.includes("同名"), true);
});
