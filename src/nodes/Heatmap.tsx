import type { CSSProperties } from "react";

import type { NodeRenderProps } from "./manifest.ts";
import { isEnglish, t } from "../i18n.ts";
import {
	buildHeatmap,
	heatmapField,
	windowDays,
} from "../model/heatmap.ts";
import type { HeatmapCount, HeatmapField, HeatmapGrid, HeatmapWeekStart } from "../model/heatmap.ts";
import type { NoteSource } from "../model/noteList.ts";
import { asBoolean, asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { collectNotes } from "./noteSource.ts";
import { useToday } from "./useNow.ts";

/**
 * The three weekday rows that get a label, out of the seven in a column.
 *
 * 1-based, and counting the first day of the week as row 1, the same way the
 * cells are laid out, so the label in a row is the weekday that row holds.
 */
const LABEL_ROWS = [1, 3, 5] as const;

/** How a day is shaded, in words, for the reader who wonders what a square means. */
const FIELD_LABELS: Record<HeatmapField, string> = {
	filename: t("按文件名里的日期", "by the date in the filename"),
	ctime: t("按文件创建时间", "by file creation time"),
	mtime: t("按最后修改时间", "by last modified time"),
};

/**
 * A year of days as one small square each, shaded by how many notes it holds.
 *
 * The counting is `collectNotes` + `scopeNotes`, the same pair the count, the
 * chart, the list and the timeline use, so a grid of a folder and a count of
 * that folder cannot disagree. What this file adds is the layout: columns are
 * weeks, rows are weekdays, and the last column is the week you are in.
 *
 * Unlike the calendar this node is not interactive: the grid answers "how much
 * have I been writing", and a square is two dozen pixels, too small to be the
 * target for opening a day's note when the calendar beside it already is.
 */
export function HeatmapNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	// Day granularity: nothing finer can change a square.
	const today = useToday();

	const title = asString(node.props.title).trim();
	const source = selectProp(node.type, "source", node.props) as NoteSource;
	const target = asString(node.props.target).trim();
	const days = windowDays(selectProp(node.type, "days", node.props));
	const count = selectProp(node.type, "count", node.props) as HeatmapCount;
	const weekStart = selectProp(node.type, "weekStart", node.props) as HeatmapWeekStart;
	const showSummary = asBoolean(node.props.showSummary, true);

	const field = heatmapField(count, source);
	// Tags are only read when they are what the grid is about, the rule every
	// other data node follows: `getAllTags` over the vault is the costly half.
	const notes = collectNotes(ctx.app, source === "tag");

	const grid = buildHeatmap(notes, { source, target }, { to: today, days, weekStart, field });

	return (
		<div className="panel-node panel-heatmap">
			{title ? <div className="panel-heatmap__title">{title}</div> : null}

			<Grid grid={grid} weekStart={weekStart} />

			{showSummary ? (
				<div className="panel-heatmap__summary">
					<span>
						{FIELD_LABELS[field]} ·{" "}
						{t(`${grid.total} 篇 · 有记录 ${grid.active} 天`, `${grid.total} notes · ${grid.active} active day(s)`)}
					</span>
					{grid.streak > 0 ? (
						<span>{t(`连续 ${grid.streak} 天`, `${grid.streak}-day streak`)}</span>
					) : null}
				</div>
			) : null}

			{grid.total === 0 ? (
				<div className="panel-heatmap__empty">
					{emptyMessage(field, source, target)}
				</div>
			) : null}
		</div>
	);
}

/**
 * Why the grid is empty, which under `filename` is not the same answer as "no
 * notes": a folder full of notes that are not named after a date has notes and
 * still no days, and saying so is the difference between a setting to change and
 * a bug to report.
 */
function emptyMessage(field: HeatmapField, source: NoteSource, target: string): string {
	const where = describeScope(source, target);
	if (isEnglish()) {
		if (field === "filename") {
			return where
				? `Notes in ${where} do not start with a date`
				: "No dated filenames in this period";
		}
		return where ? `No notes in ${where} in this period` : "No notes to count in this period";
	}
	if (field === "filename") {
		return where ? `${where}的笔记文件名开头没有日期` : "这段时间里没有文件名带日期的笔记";
	}
	return where ? `${where}在这段时间里没有笔记` : "这段时间里没有可以统计的笔记";
}

/**
 * The scope, named the way a sentence needs it: one short folder rather than a
 * path, and "these folders" rather than a list of two that runs off the card.
 */
function describeScope(source: NoteSource, target: string): string {
	const names = target
		.split(/[\n,，;；]/)
		.map((part) => part.trim())
		.filter((part) => part.length > 0);
	if (names.length === 0) return "";
	if (source === "tag") {
		const tag = names[0].replace(/^#/, "");
		return isEnglish() ? `#${tag}` : `「#${tag}」`;
	}
	if (names.length > 1) return t("这些文件夹", "these folders");
	const name = names[0].replace(/\/+$/, "").split("/").pop() || names[0];
	return isEnglish() ? `"${name}"` : `「${name}」`;
}

/**
 * The squares, the month labels and the legend.
 *
 * Built as a grid rather than absolutely placed squares: `grid-auto-flow:
 * column` with seven rows puts day *n* in the right weekday row and week column
 * without any arithmetic here.
 *
 * All four parts are placed in that one grid, months over the columns, weekday
 * labels beside the rows, legend under the cells, so the labels are aligned by
 * the layout rather than by matching numbers in two places. The square size
 * itself is a stylesheet decision; what this file hands it is how many columns
 * there are, which is the one thing the stylesheet cannot know.
 *
 * Three weekday labels, not seven: rows 1, 3 and 5 of seven. A label on every row
 * is more text than a year of squares needs, and the ones kept are the rows a
 * glance actually uses to find a day.
 */
function Grid({ grid, weekStart }: { grid: HeatmapGrid; weekStart: HeatmapWeekStart }) {
	const rowLabels =
		weekStart === "monday"
			? [t("一", "Mo"), t("三", "We"), t("五", "Fr")]
			: [t("日", "Su"), t("二", "Tu"), t("四", "Th")];
	const columns = Math.max(1, grid.weeks.length);

	return (
		<div
			className="panel-heatmap__grid"
			style={{ "--panel-heat-columns": String(columns) } as CSSProperties}
		>
			<div className="panel-heatmap__months" aria-hidden="true">
				{grid.months.map((month) => (
					<span
						className="panel-heatmap__month"
						key={`${month.column}-${month.label}`}
						style={{ gridColumn: month.column + 1 }}
					>
						{month.label}
					</span>
				))}
			</div>

			<div className="panel-heatmap__rows" aria-hidden="true">
				{rowLabels.map((label, index) => (
					<span key={label} style={{ gridRow: LABEL_ROWS[index] }}>
						{label}
					</span>
				))}
			</div>

			<div className="panel-heatmap__cells">
				{grid.days.map((day) => (
					<span
						className={`panel-heatmap__cell is-level-${day.level}`}
						key={day.key}
						title={t(`${day.label}：${day.count} 篇`, `${day.label}: ${day.count} notes`)}
					/>
				))}
			</div>

			<div className="panel-heatmap__legend" aria-hidden="true">
				<span>{t("少", "Less")}</span>
				{Array.from({ length: 5 }, (_, level) => (
					<span className={`panel-heatmap__cell is-level-${level} is-legend`} key={level} />
				))}
				<span>{t("多", "More")}</span>
			</div>
		</div>
	);
}
