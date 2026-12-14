import { useEffect, useState } from "react";
import { Notice, TFile, parseYaml } from "obsidian";

import type { NodeProps } from "../format/schema.ts";
import { t } from "../i18n.ts";
import { checkinState, parseTasks, planToggle } from "../model/checkin.ts";
import type { TogglePlan } from "../model/checkin.ts";
import {
	DEFAULT_DAY_NAME_FORMAT,
	dailyNoteTarget,
	expandDayTokens,
} from "../model/dailyNote.ts";
import type { DailyNoteTarget } from "../model/dailyNote.ts";
import { asString } from "../model/props.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";
import { createNoteFile } from "./dailyNote.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { useToday } from "./useNow.ts";
import { editFrontMatter } from "./vaultWrite.ts";

/**
 * A few daily habits, ticked off into the day's own note.
 *
 * The record lives in the daily note's frontmatter, one boolean per task, so
 * there is no second store to keep in sync, and the day's note shows what was
 * done without the panel being open. A day with no note yet gets one, by the
 * same folder-and-name rule the calendar uses, including its template route.
 *
 * Nothing is counted across days: a streak or a heat map would mean reading
 * every daily note's frontmatter on each repaint, and this widget's job is the
 * day you are looking at.
 */
export function CheckinNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	const today = useToday();

	const title = asString(node.props.title).trim();
	const tasks = parseTasks(asString(node.props.tasks));
	const folder = asString(node.props.folder).trim();

	const target = dailyNoteTarget(
		expandDayTokens(folder, today),
		expandDayTokens(nameFormat(node.props), today),
	);

	const [frontmatter, setFrontmatter] = useState<Record<string, unknown> | null>(null);
	const [version, setVersion] = useState(0);

	// Read through `vault.read`, not the metadata cache: the cache lags a write
	// by a moment, and a checkbox that snaps back for a frame reads as a bug.
	useEffect(() => {
		const file = ctx.app.vault.getAbstractFileByPath(target.path);
		if (!(file instanceof TFile)) {
			setFrontmatter(null);
			return;
		}

		let cancelled = false;
		void ctx.app.vault.read(file).then(
			(text) => {
				if (!cancelled) setFrontmatter(readFrontMatter(text));
			},
			() => {
				if (!cancelled) setFrontmatter(null);
			},
		);
		return () => {
			cancelled = true;
		};
	}, [ctx.app, target.path, version]);

	const state = checkinState(tasks, frontmatter);

	const toggle = async (task: string) => {
		if (!ctx.interactive) return;

		// No folder means the note would land at the vault root, where nothing
		// would ever look for it. Say so instead of making one there.
		if (!folder) {
			new Notice(t("Panel：先给打卡选一个日记文件夹，再点", "Panel: pick a daily note folder for this check-in first"));
			return;
		}

		try {
			const file = await ensureNote(ctx.app, target, asString(node.props.template).trim());
			const plan: TogglePlan = await editFrontMatter(ctx.app, file, (values) => {
				const outcome = planToggle(values[task]);
				if (outcome.ok) values[task] = outcome.value;
				return outcome;
			});

			if (!plan.ok) {
				new Notice(`${t("Panel：", "Panel: ")}"${task}", ${plan.message}`);
				return;
			}
			setVersion((current) => current + 1);
		} catch (error) {
			new Notice(`${t("Panel：写", "Panel: could not write")} ${target.path}: ${String(error)}`);
		}
	};

	return (
		<div className="panel-node panel-checkin">
			{title ? <div className="panel-checkin__title">{title}</div> : null}
			<div className="panel-checkin__summary">
				{t(`今天 ${state.done}/${state.total}`, `Today ${state.done}/${state.total}`)}
			</div>

			{tasks.length === 0 ? (
				<div className="panel-checkin__empty">{t("还没有任务，在属性里一行写一个", "No tasks yet. Enter one per line in the properties.")}</div>
			) : (
				<div className="panel-checkin__tasks">
					{state.rows.map((row) => (
						<button
							type="button"
							role="checkbox"
							aria-checked={row.done}
							key={row.name}
							className={`panel-checkin__task${row.done ? " is-done" : ""}`}
							onClick={() => void toggle(row.name)}
						>
							<span className="panel-checkin__box" aria-hidden="true" />
							<span className="panel-checkin__name">{row.name}</span>
						</button>
					))}
				</div>
			)}
		</div>
	);
}

function nameFormat(props: NodeProps): string {
	return asString(props.nameFormat, DEFAULT_DAY_NAME_FORMAT).trim() || DEFAULT_DAY_NAME_FORMAT;
}

/** The day's note, created when it is not there yet. */
async function ensureNote(
	app: RenderContextValue["app"],
	target: DailyNoteTarget,
	templatePath: string,
): Promise<TFile> {
	const existing = app.vault.getAbstractFileByPath(target.path);
	if (existing instanceof TFile) return existing;
	return createNoteFile(app, target, templatePath);
}

/** A note's frontmatter block, or `null` when it has none worth reading. */
function readFrontMatter(text: string): Record<string, unknown> | null {
	const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
	if (!match) return null;
	try {
		const parsed: unknown = parseYaml(match[1]);
		return parsed && typeof parsed === "object"
			? (parsed as Record<string, unknown>)
			: null;
	} catch {
		return null;
	}
}
