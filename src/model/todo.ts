/**
 * The task list a note already keeps.
 *
 * The store is the checkbox itself, `- [ ] 写周报` in a daily note, and not a
 * copy of it in a panel file or a property. That is the whole design: the panel
 * and the note cannot disagree because there is only one of them, the checkbox
 * survives the panel being closed, Obsidian's search and Dataview can find the
 * open items, and the note still reads as a note anywhere else.
 *
 * Which means a click has to rewrite a *line* rather than a value, and the line
 * number is as old as the render that drew it. Everything here is therefore
 * built around the text of a task rather than its position: see `findTaskLine`.
 *
 * Pure, so the fiddly parts, a box inside a fenced code block, a nested task, a
 * line that only looks like one, are covered by tests.
 */

/** Where a todo node reads from. */
export const TODO_SOURCES = ["today", "file", "folder"] as const;
export type TodoSource = (typeof TODO_SOURCES)[number];

/** One checkbox line in a note. */
export interface TodoItem {
	/** The note the line lives in. */
	path: string;
	/** 0-based line index, so a toggle rewrites exactly one line. */
	line: number;
	/** The task's own text, without the bullet, the box or the indentation. */
	text: string;
	done: boolean;
	/** Leading whitespace, so a nested task still reads as nested. */
	indent: string;
}

/**
 * A bullet or an ordered item followed by a box.
 *
 * Both list markers, because Obsidian renders `1. [ ]` as a checkbox too, and a
 * panel that showed only the dash would be quietly missing half a note's tasks.
 */
const TASK_LINE = /^([ \t]*)(?:[-*+]|\d{1,9}[.)])[ \t]+\[([ xX])\][ \t]?(.*)$/;

/** The opening or closing of a fenced block; anything between them is not a task. */
const FENCE_LINE = /^[ \t]*(```|~~~)/;

/** An ATX heading, and how many `#` it has. */
const HEADING_LINE = /^(#{1,6})[ \t]+(.*)$/;

/** A line without the `\r` of a CRLF file, so the patterns can end in `$`. */
function withoutCr(line: string): string {
	return line.endsWith("\r") ? line.slice(0, -1) : line;
}

/**
 * Every task in one note's lines.
 *
 * Fenced blocks are skipped: a note about markdown that shows `- [ ]` as an
 * example is not asking to be ticked off. Indented code blocks are not. Telling
 * those apart needs the whole block structure, and a task written at four spaces
 * inside a list is far more common in a real note than a task indented as code.
 *
 * A box with no text is dropped rather than drawn as a blank row: templates
 * leave `- [ ]` behind, and an empty checkbox is not something anyone can do.
 */
export function parseTodoLines(path: string, lines: readonly string[]): TodoItem[] {
	const items: TodoItem[] = [];
	let fence: string | null = null;

	lines.forEach((raw, index) => {
		const line = withoutCr(raw);

		const fenceMatch = FENCE_LINE.exec(line);
		if (fenceMatch) {
			if (fence === null) fence = fenceMatch[1];
			else if (line.trim().startsWith(fence)) fence = null;
			return;
		}
		if (fence !== null) return;

		const match = TASK_LINE.exec(line);
		if (!match) return;
		const text = match[3].trim();
		if (!text) return;

		items.push({ path, line: index, text, done: match[2] !== " ", indent: match[1] });
	});

	return items;
}

/** The same line with its box flipped, or `null` when it is not a task. */
export function toggleLine(line: string): string | null {
	const match = TASK_LINE.exec(withoutCr(line));
	if (!match) return null;
	const box = match[2] === " " ? "[x]" : "[ ]";
	// The first bracket of this shape in the line is the box: `TASK_LINE` only
	// matches when a bullet sits immediately before it.
	return withoutCr(line).replace(/\[([ xX])\]/, box);
}

/**
 * Which line a click should rewrite, given the note as it is *now*.
 *
 * The line number was drawn from a render that may be seconds old, and the note
 * may have gained a line above it since. When the number no longer holds the
 * same task, the task is looked for by its text instead, and when it is gone
 * altogether the answer is `-1`, so the click does nothing rather than ticking
 * whatever has moved into its place.
 */
export function findTaskLine(
	lines: readonly string[],
	at: number,
	text: string,
	done: boolean,
): number {
	const items = parseTodoLines("", lines);
	const exact = items.find(
		(item) => item.line === at && item.text === text && item.done === done,
	);
	if (exact) return exact.line;
	const moved = items.find((item) => item.text === text && item.done === done);
	return moved ? moved.line : -1;
}

/**
 * Where a new task goes, as a line index to insert at.
 *
 * `heading` names the section to keep the list in, matched loosely, because a
 * template's heading is usually decorated (`## 1 ***任务记录***`) and asking a
 * person to retype it exactly would be a trap. The section ends at the next
 * heading of the same or a higher level, and the task lands after its last line
 * rather than after the blank lines that separate sections.
 *
 * With no heading, or no section by that name, the task goes under the last task
 * already in the note, and failing that at the end of the file.
 */
function insertIndex(lines: readonly string[], heading: string): number {
	const needle = heading.trim().toLowerCase();
	if (needle) {
		const start = lines.findIndex((line) => {
			const match = HEADING_LINE.exec(withoutCr(line));
			return match !== null && match[2].toLowerCase().includes(needle);
		});
		if (start >= 0) {
			const level = (HEADING_LINE.exec(withoutCr(lines[start])) as RegExpExecArray)[1].length;
			let end = lines.length;
			for (let i = start + 1; i < lines.length; i += 1) {
				const match = HEADING_LINE.exec(withoutCr(lines[i]));
				if (match && match[1].length <= level) {
					end = i;
					break;
				}
			}
			let at = end;
			while (at > start + 1 && withoutCr(lines[at - 1]).trim() === "") at -= 1;
			return at;
		}
	}

	let last = -1;
	lines.forEach((line, index) => {
		if (TASK_LINE.test(withoutCr(line))) last = index;
	});
	return last >= 0 ? last + 1 : lines.length;
}

/**
 * The lines with one more task in them.
 *
 * The new task takes the indentation of the task it lands beside, so adding to a
 * nested list does not put the new item at the top level. CRLF files keep their
 * endings: the new line gets the same `\r` as the ones around it.
 */
export function insertTodo(
	lines: readonly string[],
	text: string,
	heading: string,
): string[] {
	const task = text.trim();
	if (!task) return [...lines];

	const at = insertIndex(lines, heading);
	const eol = lines.some((line) => line.endsWith("\r")) ? "\r" : "";

	let indent = "";
	for (let i = at - 1; i >= 0; i -= 1) {
		const match = TASK_LINE.exec(withoutCr(lines[i]));
		if (match) {
			indent = match[1];
			break;
		}
	}

	const next = [...lines];
	next.splice(at, 0, `${indent}- [ ] ${task}${eol}`);
	return next;
}

export interface TodoSummary {
	done: number;
	total: number;
	open: number;
}

/** How much of the list is done, over everything in scope, not just what fits. */
export function todoSummary(items: readonly TodoItem[]): TodoSummary {
	const done = items.filter((item) => item.done).length;
	return { done, total: items.length, open: items.length - done };
}

/**
 * The rows to draw: the whole list, or only what is left, cut to `limit`.
 *
 * Document order rather than open-first: the panel is showing a note's lines, and
 * a task that jumps to the bottom the moment it is ticked would make the click
 * feel like it deleted something. A folder-wide view wants the opposite. That
 * is what turning `showDone` off is for.
 */
export function visibleTodos(
	items: readonly TodoItem[],
	showDone: boolean,
	limit: number,
): TodoItem[] {
	const rows = showDone ? items : items.filter((item) => !item.done);
	return rows.slice(0, Math.max(1, Math.floor(limit)));
}
