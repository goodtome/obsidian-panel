import assert from "node:assert/strict";
import test from "node:test";

import { createPanelFile, newNode } from "../src/format/schema.ts";
import {
	EMPTY_HISTORY,
	MAX_STEPS,
	canRedo,
	canUndo,
	record,
	redo,
	undo,
} from "../src/model/history.ts";
import type { History, Step } from "../src/model/history.ts";

/** A distinguishable state; the label stands in for which edit produced it. */
function state(label: string, selectedId: string | null = null): Step {
	return { file: createPanelFile(newNode("n1", "stack", { label })), selectedId };
}

function labelOf(step: Step): string {
	return step.file.root.props.label as string;
}

/** Move the way the view does: record where we were, then land on the new state. */
function edit(
	history: History,
	from: Step,
	to: Step,
	run: string | null = null,
): { history: History; step: Step } {
	return { history: record(history, from, run), step: to };
}

test("nothing is undoable or redoable to begin with", () => {
	assert.equal(canUndo(EMPTY_HISTORY), false);
	assert.equal(canRedo(EMPTY_HISTORY), false);
	assert.equal(undo(EMPTY_HISTORY, state("a")), null);
	assert.equal(redo(EMPTY_HISTORY, state("a")), null);
});

test("one change is one step back", () => {
	const first = edit(EMPTY_HISTORY, state("a"), state("b"));

	const back = undo(first.history, first.step);
	assert.ok(back);
	assert.equal(labelOf(back.step), "a");
	assert.equal(canUndo(back.history), false);
	assert.equal(canRedo(back.history), true);
});

test("a run of edits to one field collapses into a single step", () => {
	// Typing "hello" is five `apply` calls, and must not be five undos.
	let history = EMPTY_HISTORY;
	let present = state("");

	for (const text of ["h", "he", "hel", "hell", "hello"]) {
		const next = edit(history, present, state(text), "n5:source");
		history = next.history;
		present = next.step;
	}

	const back = undo(history, present);
	assert.ok(back);
	assert.equal(labelOf(back.step), "", "one undo returns to before the run started");
});

test("a different run starts a new step", () => {
	const one = edit(EMPTY_HISTORY, state("a"), state("b"), "n5:source");
	const two = edit(one.history, one.step, state("c"), "n5:title");

	const back = undo(two.history, two.step);
	assert.ok(back);
	assert.equal(labelOf(back.step), "b");
});

test("a discrete action never merges, even twice in a row", () => {
	// Two clicks on a toggle are two undos, not one.
	const one = edit(EMPTY_HISTORY, state("a"), state("b"));
	const two = edit(one.history, one.step, state("c"));

	const back = undo(two.history, two.step);
	assert.ok(back);
	assert.equal(labelOf(back.step), "b");
});

test("an edit after an undo throws away the redo branch", () => {
	const first = edit(EMPTY_HISTORY, state("a"), state("b"));
	const back = undo(first.history, first.step);
	assert.ok(back);

	// Undone to "a", then edited to "c" instead of redoing: "b" is gone for good.
	const branched = edit(back.history, back.step, state("c"));
	assert.equal(canRedo(branched.history), false);
});

test("redo returns to where the undo came from", () => {
	let history = EMPTY_HISTORY;
	let present = state("a");
	for (const next of ["b", "c"]) {
		const step = edit(history, present, state(next));
		history = step.history;
		present = step.step;
	}

	const one = undo(history, present);
	assert.ok(one);
	const two = undo(one.history, one.step);
	assert.ok(two);
	assert.equal(labelOf(two.step), "a");

	const forward = redo(two.history, two.step);
	assert.ok(forward);
	assert.equal(labelOf(forward.step), "b");

	const again = redo(forward.history, forward.step);
	assert.ok(again);
	assert.equal(labelOf(again.step), "c");
	assert.equal(canRedo(again.history), false);
});

test("redoing a collapsed run lands at the end of the run, not the middle", () => {
	let history = EMPTY_HISTORY;
	let present = state("a");
	for (const next of ["b", "c"]) {
		const step = edit(history, present, state(next), "n5:source");
		history = step.history;
		present = step.step;
	}

	const back = undo(history, present);
	assert.ok(back);
	assert.equal(labelOf(back.step), "a", "the whole run is one step");

	const forward = redo(back.history, back.step);
	assert.ok(forward);
	assert.equal(labelOf(forward.step), "c", "not back into the middle of it");
});

test("an undo ends the run, so the next keystroke is its own step", () => {
	const first = edit(EMPTY_HISTORY, state("a"), state("b"), "n5:source");
	const back = undo(first.history, first.step);
	assert.ok(back);

	// Same run name as before the undo, and it must still start a new step:
	// otherwise this keystroke would be unreachable by undo.
	const typed = edit(back.history, back.step, state("c"), "n5:source");
	const again = undo(typed.history, typed.step);
	assert.ok(again);
	assert.equal(labelOf(again.step), "a");
});

test("the cap drops the oldest step, not the newest", () => {
	let history = EMPTY_HISTORY;
	let present = state("s0");

	for (let i = 1; i <= MAX_STEPS + 10; i += 1) {
		const step = edit(history, present, state(`s${i}`));
		history = step.history;
		present = step.step;
	}

	assert.equal(history.past.length, MAX_STEPS);
	assert.equal(labelOf(history.past[0]), "s10", "the ten oldest steps fell off the end");
	assert.equal(labelOf(history.past[MAX_STEPS - 1]), `s${MAX_STEPS + 9}`);
});

test("the selection travels with the state it belonged to", () => {
	// Deleting the selected node clears the selection; undoing the delete should
	// bring back what you were working on, not just the node.
	const before = state("a", "n9");
	const after = state("b", null);

	const history = record(EMPTY_HISTORY, before, null);
	const back = undo(history, after);
	assert.ok(back);
	assert.equal(back.step.selectedId, "n9");

	const forward = redo(back.history, back.step);
	assert.ok(forward);
	assert.equal(forward.step.selectedId, null);
});

test("record does not mutate the history it was given", () => {
	const before = state("a");
	const history = record(EMPTY_HISTORY, before, null);
	record(history, state("b"), null);

	assert.equal(history.past.length, 1);
	assert.equal(EMPTY_HISTORY.past.length, 0);
});
