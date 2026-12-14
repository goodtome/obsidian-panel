/**
 * The task list behind a check-in widget.
 *
 * Where the check marks live is the design decision worth stating: in the
 * *daily note's own frontmatter*, one boolean per task. That means a check-in
 * needs no file format of its own, no folder to keep in sync, and the record is
 * readable, and editable, in the note it belongs to. The alternative, a note
 * per check-in, was what the old plugin did, and its folder in this vault was
 * never even created.
 *
 * Pure, so the awkward parts (a duplicate task, a task name already used as a
 * frontmatter key for something else) are covered by tests.
 */
import { t } from "../i18n.ts";

/** One task in the list, and whether today's note says it is done. */
export interface CheckinRow {
	name: string;
	done: boolean;
}

export interface CheckinState {
	rows: CheckinRow[];
	done: number;
	total: number;
}

/**
 * One task per line.
 *
 * Blank lines are dropped and a repeated name keeps its first position: a
 * duplicated line would otherwise produce two rows toggling the same key, which
 * looks like the checkbox bouncing back.
 */
export function parseTasks(text: string): string[] {
	const seen = new Set<string>();
	for (const line of text.split("\n")) {
		const name = line.trim();
		if (name) seen.add(name);
	}
	return [...seen];
}

/** Each task's row, read against a note's frontmatter. */
export function checkinState(
	tasks: readonly string[],
	frontmatter: Record<string, unknown> | null,
): CheckinState {
	const rows = tasks.map((name) => ({ name, done: frontmatter?.[name] === true }));
	return { rows, done: rows.filter((row) => row.done).length, total: rows.length };
}

export type TogglePlan =
	| { ok: true; value: boolean }
	| { ok: false; message: string };

/**
 * What a click should write, or why it must not.
 *
 * A task is written as its own frontmatter key, so a task named `tags` or
 * `aliases`, or any name already holding a string, a date, a list, would
 * overwrite real data. Booleans flip; an absent key starts at `true`; anything
 * else is refused with the reason, because a checkbox that silently ate a note's
 * tags is much worse than one that explains it cannot.
 */
export function planToggle(current: unknown): TogglePlan {
	if (current === undefined || current === null) return { ok: true, value: true };
	if (typeof current === "boolean") return { ok: true, value: !current };
	return {
		ok: false,
		message: t(
			"这个笔记里已经有同名的属性，而且不是勾选值，没敢覆盖",
			"This note already has a property with the same name, and it is not a checkbox, so it was left alone",
		),
	};
}
