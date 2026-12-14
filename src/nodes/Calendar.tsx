import { useState } from "react";

import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import {
	dayKey,
	dayLabel,
	markDays,
	markedCount,
	monthGrid,
	shiftMonth,
	weekdayLabels,
} from "../model/calendar.ts";
import type { WeekStart } from "../model/calendar.ts";
import { lunarCellLabel } from "../model/lunar.ts";
import { asBoolean, asNumber, asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { createDay, openDay } from "./dailyNote.ts";
import { useToday } from "./useNow.ts";

const MONTHS_EN = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

/**
 * A month grid with a mark on every day that has a note.
 *
 * The marks come from the vault's own filenames rather than from a list kept
 * here, so the calendar is correct the moment a daily note is written and needs
 * no maintenance. Which notes count is `folder` plus a leading date. See
 * `src/model/calendar.ts` for why an unset folder marks nothing.
 *
 * The month on screen is render-time state, like the tab container's page: it
 * is a way of looking at the panel, not part of the panel, so paging back to
 * August does not dirty the file.
 */
export function CalendarNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	// Only the day matters here, so this is the day-granularity clock: a new note
	// arrives as a vault event (see `watchVault`), and the only thing left that
	// can change this grid on its own is midnight passing.
	const today = useToday();

	const folder = asString(node.props.folder).trim();
	const weekStart = selectProp(node.type, "weekStart", node.props) as WeekStart;
	const showCount = asBoolean(node.props.showCount, true);
	const showLunar = asBoolean(node.props.showLunar, false);
	const title = asString(node.props.title).trim();
	// 0 means "whatever the layout gives": no width cap, and the height the
	// weeks need. Both are pixel values rather than shares, because what a
	// calendar wants is a square-ish grid, not a fraction of a row.
	const maxWidth = Math.round(asNumber(node.props.maxWidth, 0));
	const height = Math.round(asNumber(node.props.height, 0));

	const [shown, setShown] = useState(() => ({
		year: today.getFullYear(),
		month: today.getMonth(),
	}));

	const marks = markDays(
		ctx.app.vault.getMarkdownFiles().map((file) => file.path),
		folder,
	);
	const weeks = monthGrid(shown.year, shown.month, weekStart, marks);
	const labels = weekdayLabels(weekStart);
	const todayKey = dayKey(today.getFullYear(), today.getMonth(), today.getDate());
	const count = markedCount(weeks);
	const isThisMonth =
		shown.year === today.getFullYear() && shown.month === today.getMonth();

	const createOnClick = asBoolean(node.props.createOnClick, false);

	/**
	 * What a click on a day does: open the note it has, or make one.
	 *
	 * Both open in a new tab rather than the current one: this panel is usually
	 * the homepage, and losing it to read or write one day's notes would mean
	 * opening it again every time. In edit mode a click selects the node instead,
	 * the same rule the card and button nodes follow.
	 */
	const onDay = (day: number, notes: readonly string[]) => {
		if (!ctx.interactive) return;
		if (notes.length > 0) openDay(ctx, notes[0]);
		else void createDay(ctx, new Date(shown.year, shown.month, day), node.props);
	};

	/**
	 * Paging the month, a way of looking at the panel, not an edit to it.
	 *
	 * Still refused in edit mode, for the same reason a day click is: there a
	 * click is how a node gets selected, and a grid that jumped to another
	 * month every time someone aimed at it would be fighting the editor.
	 */
	const step = (delta: number) => {
		if (!ctx.interactive) return;
		setShown((current) => shiftMonth(current.year, current.month, delta));
	};

	const backToToday = () => {
		if (!ctx.interactive) return;
		setShown({ year: today.getFullYear(), month: today.getMonth() });
	};

	return (
		<div
			className={`panel-node panel-calendar${height > 0 ? " is-sized" : ""}`}
			style={
				maxWidth > 0 || height > 0
					? {
							...(maxWidth > 0 ? { width: `${maxWidth}px` } : null),
							...(height > 0 ? { height: `${height}px` } : null),
						}
					: undefined
			}
		>
			{title ? <div className="panel-calendar__title">{title}</div> : null}

			<div className="panel-calendar__head">
				<button
					type="button"
					className="panel-calendar__nav"
					aria-label={t("上个月", "Previous month")}
					onClick={() => step(-1)}
				>
					‹
				</button>
				<button
					type="button"
					className={`panel-calendar__month${isThisMonth ? "" : " is-away"}`}
					title={isThisMonth ? undefined : t("回到本月", "Back to this month")}
					onClick={backToToday}
				>
					{t(
						`${shown.year} 年 ${shown.month + 1} 月`,
						`${MONTHS_EN[shown.month]} ${shown.year}`,
					)}
				</button>
				<button
					type="button"
					className="panel-calendar__nav"
					aria-label={t("下个月", "Next month")}
					onClick={() => step(1)}
				>
					›
				</button>
			</div>

			<div className="panel-calendar__weekdays">
				{labels.map((label) => (
					<span className="panel-calendar__weekday" key={label}>
						{label}
					</span>
				))}
			</div>

			<div className="panel-calendar__grid">
				{weeks.flat().map((cell, index) => {
					if (cell.day === null) {
						return (
							<span
								className="panel-calendar__day is-blank"
								key={`blank-${index}`}
							/>
						);
					}

					// Read out of the cell so the closure below sees a number, not a
					// `number | null` the null check cannot narrow inside it.
					const day = cell.day;
					const key = dayKey(shown.year, shown.month, day);
					const marked = cell.notes.length > 0;
					const creatable = createOnClick && !marked;
					const lunar = showLunar
						? lunarCellLabel(new Date(shown.year, shown.month, day))
						: "";
					const className = [
						"panel-calendar__day",
						marked ? "is-marked" : "",
						creatable ? "is-creatable" : "",
						key === todayKey ? "is-today" : "",
						lunar ? "has-lunar" : "",
					]
						.filter(Boolean)
						.join(" ");
					const hint = marked
						? cell.notes.join("\n")
						: creatable
							? t(
									`点一下新建 ${dayLabel(shown.year, shown.month, day)} 的日记`,
									`Click to create the daily note for ${dayLabel(shown.year, shown.month, day)}`,
								)
							: undefined;

					// The lunar line sits under the number, in the same cell, so a day
					// reads as one thing rather than as two columns of dates.
					const content = lunar ? (
						<>
							<span className="panel-calendar__num">{day}</span>
							<span className="panel-calendar__lunar">{lunar}</span>
						</>
					) : (
						day
					);

					// A day is a button when clicking it leads somewhere: it has a note
					// to open, or creating is on and this is where a new one would go.
					// Otherwise it stays inert. A button that does nothing lies.
					return marked || creatable ? (
						<button
							type="button"
							className={className}
							key={key}
							title={hint}
							onClick={() => onDay(day, cell.notes)}
						>
							{content}
						</button>
					) : (
						<span className={className} key={key}>
							{content}
						</span>
					);
				})}
			</div>

			{showCount ? (
				<div className="panel-calendar__count">
					{folder
						? t(`本月记录 ${count} 天`, `This month: ${count} day(s) recorded`)
						: t(
								"还没选文件夹，不知道要标记哪些天",
								"No folder selected, so no days can be marked",
							)}
				</div>
			) : null}
		</div>
	);
}
