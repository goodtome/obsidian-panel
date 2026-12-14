import { useEffect, useState } from "react";
import { Notice, TFile } from "obsidian";
import type { App } from "obsidian";

import { t } from "../i18n.ts";
import { markScopes } from "../model/calendar.ts";
import {
	DEFAULT_DAY_NAME_FORMAT,
	dailyNoteTarget,
	expandDayTokens,
} from "../model/dailyNote.ts";
import type { DailyNoteTarget } from "../model/dailyNote.ts";
import { asBoolean, asNumber, asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import {
	findTaskLine,
	insertTodo,
	parseTodoLines,
	todoSummary,
	toggleLine,
	visibleTodos,
} from "../model/todo.ts";
import type { TodoItem, TodoSource } from "../model/todo.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { createNoteFile } from "./dailyNote.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { fileOf } from "./noteSource.ts";
import { useToday } from "./useNow.ts";

/** One note's text, split into lines. */
interface Doc {
	path: string;
	lines: string[];
}

/** What the scope turned out to be: the notes to read, and where a new task goes. */
interface TodoScope {
	files: TFile[];
	/** The one note new tasks go into, when it exists. */
	file: TFile | null;
	/** Where to create that note, when it does not exist yet. */
	create: DailyNoteTarget | null;
	/** The template a created note is handed to, as the calendar and the check-in do. */
	template: string;
}

/**
 * A note's own checkboxes, tickable from a panel.
 *
 * The list is the note, `- [ ] 写周报`, not a copy of it. A click rewrites that
 * one line, so the note stays readable in any editor, Obsidian's search finds
 * the open items, and closing the panel loses nothing. It also means the panel
 * and the note cannot drift: there is no second store to keep in step.
 *
 * Reading is `cachedRead` rather than `read`: a folder scope can cover hundreds
 * of notes, and the cache is what makes a repaint of the homepage cheap. Writes
 * go through `vault.process`, which re-reads the file inside the write, so an
 * edit landing in another pane between the render and the click is not
 * clobbered. `findTaskLine` then decides whether the line is still the task the
 * click was aimed at.
 */
export function TodoNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	// Day granularity: only "which note is today's" can change at midnight.
	const today = useToday();

	const title = asString(node.props.title).trim();
	const source = selectProp(node.type, "source", node.props) as TodoSource;
	const showDone = asBoolean(node.props.showDone, true);
	const limit = Math.round(asNumber(node.props.limit, 20));
	const heading = asString(node.props.heading).trim();

	const scope = resolveScope(ctx.app, source, node.props, today);
	// A string rather than the arrays themselves: `scope` is rebuilt on every
	// render, and an effect keyed on it would re-read the vault every time.
	const scopeKey = `${source}|${scope.file?.path ?? ""}|${scope.create?.path ?? ""}|${scope.files
		.map((file) => file.path)
		.join("\n")}`;

	const [docs, setDocs] = useState<Doc[] | null>(null);
	const [version, setVersion] = useState(0);
	const [adding, setAdding] = useState(false);
	const [draft, setDraft] = useState("");

	useEffect(() => {
		let cancelled = false;
		setDocs(null);

		if (scope.files.length === 0) {
			setDocs([]);
			return;
		}

		void Promise.all(
			scope.files.map(async (file) => {
				try {
					return { path: file.path, lines: (await ctx.app.vault.cachedRead(file)).split("\n") };
				} catch {
					return null;
				}
			}),
		).then((loaded) => {
			if (cancelled) return;
			setDocs(loaded.filter((doc): doc is Doc => doc !== null));
		});

		return () => {
			cancelled = true;
		};
	}, [ctx.app, scopeKey, version]);

	// The vault's own repaint ignores `modify` on purpose. No number a panel
	// draws comes from a note's text. This one does, so it listens for itself,
	// and only for the notes it is showing.
	useEffect(() => {
		const paths = new Set(scope.files.map((file) => file.path));
		if (paths.size === 0) return;

		const ref = ctx.app.vault.on("modify", (file) => {
			if (paths.has(file.path)) setVersion((current) => current + 1);
		});
		return () => {
			ctx.app.vault.offref(ref);
		};
	}, [ctx.app, scopeKey]);

	const items = (docs ?? []).flatMap((doc) => parseTodoLines(doc.path, doc.lines));
	const summary = todoSummary(items);
	const rows = visibleTodos(items, showDone, limit);
	const shown = showDone ? items.length : summary.open;
	const hidden = Math.max(0, shown - rows.length);
	const many = scope.files.length > 1;

	const toggle = async (item: TodoItem) => {
		if (!ctx.interactive) return;
		const file = fileOf(ctx.app, item.path);
		if (!file) return;

		try {
			await ctx.app.vault.process(file, (text) => {
				const lines = text.split("\n");
				const at = findTaskLine(lines, item.line, item.text, item.done);
				if (at < 0) return text;
				const next = toggleLine(lines[at]);
				if (next === null) return text;
				const cr = lines[at].endsWith("\r") ? "\r" : "";
				lines[at] = `${next}${cr}`;
				return lines.join("\n");
			});
		} catch (error) {
			new Notice(`${t("Panel：写", "Panel: could not write")} ${item.path}: ${String(error)}`);
		}
	};

	const add = async () => {
		const text = draft.trim();
		if (!text || !ctx.interactive) return;

		try {
			const file = await ensureTarget(ctx.app, scope);
			if (!file) return;
			await ctx.app.vault.process(file, (data) =>
				insertTodo(data.split("\n"), text, heading).join("\n"),
			);
			setDraft("");
			setAdding(false);
		} catch (error) {
			new Notice(`${t("Panel：新增待办失败", "Panel: could not add the task")} ${String(error)}`);
		}
	};

	if (docs === null) return <div className="panel-node panel-todo" />;

	return (
		<div className="panel-node panel-todo">
			{title || summary.total > 0 ? (
				<div className="panel-todo__head">
					{title ? <span className="panel-todo__title">{title}</span> : null}
					{summary.total > 0 ? (
						<span className="panel-todo__count">
							{summary.done}/{summary.total}
						</span>
					) : null}
				</div>
			) : null}

			{rows.length > 0 ? (
				<div className="panel-todo__tasks">
					{rows.map((row) => (
						<button
							type="button"
							role="checkbox"
							aria-checked={row.done}
							key={`${row.path}:${row.line}`}
							className={`panel-todo__task${row.done ? " is-done" : ""}`}
							style={row.indent ? { paddingLeft: `${Math.min(row.indent.length, 6) * 10 + 6}px` } : undefined}
							onClick={() => void toggle(row)}
						>
							<span className="panel-todo__box" aria-hidden="true" />
							<span className="panel-todo__name">{row.text}</span>
							{many ? <span className="panel-todo__where">{basename(row.path)}</span> : null}
						</button>
					))}
				</div>
			) : null}

			{hidden > 0 ? (
				<div className="panel-todo__more">
					{t(`还有 ${hidden} 条`, `${hidden} more`)}
				</div>
			) : null}

			{rows.length === 0 ? (
				<div className="panel-todo__empty">{emptyMessage(source, scope)}</div>
			) : null}

			{scope.file || scope.create ? (
				adding ? (
					<input
						className="panel-todo__input"
						value={draft}
						autoFocus
						placeholder={t("回车加上，Esc 取消", "Enter to add, Esc to cancel")}
						onChange={(event) => setDraft(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								void add();
							}
							if (event.key === "Escape") {
								event.preventDefault();
								event.stopPropagation();
								setDraft("");
								setAdding(false);
							}
						}}
						onBlur={() => {
							if (!draft.trim()) setAdding(false);
						}}
					/>
				) : (
					<button type="button" className="panel-todo__add" onClick={() => setAdding(true)}>
						{t("＋ 新增一条", "+ Add a task")}
					</button>
				)
			) : null}
		</div>
	);
}

/** The notes this reads, and where a new task would be written. */
function resolveScope(
	app: App,
	source: TodoSource,
	props: Record<string, unknown>,
	today: Date,
): TodoScope {
	if (source === "today") {
		const target = dailyNoteTarget(
			expandDayTokens(asString(props.folder).trim(), today),
			expandDayTokens(
				asString(props.nameFormat, DEFAULT_DAY_NAME_FORMAT).trim() || DEFAULT_DAY_NAME_FORMAT,
				today,
			),
		);
		const file = fileOf(app, target.path);
		return {
			files: file ? [file] : [],
			file,
			create: file ? null : target,
			template: asString(props.template).trim(),
		};
	}

	if (source === "file") {
		const file = fileOf(app, asString(props.file).trim());
		return { files: file ? [file] : [], file, create: null, template: "" };
	}

	const prefixes = markScopes(asString(props.target)).map((scope) => `${scope}/`);
	if (prefixes.length === 0) return { files: [], file: null, create: null, template: "" };

	const files = app.vault
		.getMarkdownFiles()
		.filter((file) => prefixes.some((prefix) => file.path.startsWith(prefix)))
		.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

	return { files, file: null, create: null, template: "" };
}

/** The note a new task goes into, created when the scope is today's and it is missing. */
async function ensureTarget(app: App, scope: TodoScope): Promise<TFile | null> {
	if (scope.file) return scope.file;
	if (!scope.create) return null;
	return createNoteFile(app, scope.create, scope.template);
}

/** The file name of a path, for the folder scope's "which note is this from". */
function basename(path: string): string {
	const name = path.slice(path.lastIndexOf("/") + 1);
	return name.replace(/\.md$/, "");
}

function emptyMessage(source: TodoSource, scope: TodoScope): string {
	if (source === "folder") {
		return t("这个文件夹里没有 - [ ] 待办", "No - [ ] tasks in this folder");
	}
	if (source === "file") {
		return scope.files.length === 0
			? t("没有选笔记，或者它已经不在了", "No note selected, or it no longer exists")
			: t("这篇笔记里还没有待办", "No tasks in this note yet");
	}
	return scope.files.length === 0
		? t("今天的日记还没建，写一条就会建出来", "Today's daily note does not exist yet. Write a task and it will be created.")
		: t("今天的日记里还没有待办", "No tasks in today's daily note yet");
}
