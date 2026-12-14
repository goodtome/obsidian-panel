/**
 * Undo and redo for the editor.
 *
 * Snapshots rather than inverse operations: `tree.ts` is immutable with
 * structural sharing, so a state is a root reference and the nodes it did not
 * touch. A snapshot of a 31-node panel costs one object per changed path. An
 * inverse-operation scheme would be more code and more places to get it wrong,
 * for a saving nobody can measure.
 *
 * Kept pure and out of the view so the parts that are easy to get subtly wrong,
 * a run of keystrokes being one step, an edit after an undo discarding the
 * redo branch, the cap dropping the *oldest* step, are covered by tests.
 */

import type { PanelFile } from "../format/schema.ts";

/** How far back you can go. Deep enough to cover a session of arranging. */
export const MAX_STEPS = 100;

export interface Step {
	file: PanelFile;
	/**
	 * The selection that went with this state, so undoing a delete brings back
	 * what you were working on rather than leaving nothing selected.
	 */
	selectedId: string | null;
}

export interface History {
	/** States you can go back to, oldest first. */
	readonly past: readonly Step[];
	/** States you undid, newest first. The next redo takes `future[0]`. */
	readonly future: readonly Step[];
	/** The run the last change belonged to; `null` means the next change starts one. */
	readonly run: string | null;
}

export const EMPTY_HISTORY: History = { past: [], future: [], run: null };

/**
 * Record the state being left behind, *before* the change lands.
 *
 * `run` names a continuous edit, typing in a field, dragging a slider, and
 * changes that share it collapse into one step. Passing `null` means "this is
 * its own step", which is what every discrete action wants: two clicks on a
 * toggle should be two undos, not one.
 */
export function record(history: History, step: Step, run: string | null): History {
	if (run !== null && history.run === run) {
		// Same run: the step already on top holds the state from before it
		// started, which is the one an undo should land on. Only the redo branch
		// has to go, since this change is newer than anything undone.
		return { past: history.past, future: [], run };
	}

	return {
		past: [...history.past, step].slice(-MAX_STEPS),
		// A new change is not reachable by redo: the branch you undid away from
		// is gone the moment you edit instead of redoing.
		future: [],
		run,
	};
}

export function canUndo(history: History): boolean {
	return history.past.length > 0;
}

export function canRedo(history: History): boolean {
	return history.future.length > 0;
}

/**
 * Step back, handing the state being left behind to the redo stack.
 *
 * Both directions end the current run: after an undo, the next keystroke is a
 * new step rather than a continuation of the one that was just undone.
 */
export function undo(history: History, present: Step): { history: History; step: Step } | null {
	const step = history.past[history.past.length - 1];
	if (!step) return null;

	return {
		history: {
			past: history.past.slice(0, -1),
			future: [present, ...history.future],
			run: null,
		},
		step,
	};
}

export function redo(history: History, present: Step): { history: History; step: Step } | null {
	const step = history.future[0];
	if (!step) return null;

	return {
		history: {
			past: [...history.past, present].slice(-MAX_STEPS),
			future: history.future.slice(1),
			run: null,
		},
		step,
	};
}
