import type { ListedNote, NoteSource } from "../model/noteList.ts";
import { timelineOrder } from "../model/noteList.ts";
import { parseDayKey } from "../model/dates.ts";
import { asNumber, asString, clamp } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { moment } from "./moment.ts";
import { collectNotes, fileOf, frontmatterString } from "./noteSource.ts";

interface When {
	time: number;
	label: string;
}

/**
 * Notes in date order, one dot per note.
 *
 * The date comes from a frontmatter property when one is named, and from the
 * file's last write otherwise. A timeline of notes with no date property is
 * still useful as "what changed recently", which is also why a note whose
 * property is missing falls back rather than vanishing.
 */
export function TimelineNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const title = asString(node.props.title).trim();
	const source = selectProp(node.type, "source", node.props) as NoteSource;
	const target = asString(node.props.target).trim();
	const dateProp = asString(node.props.dateProp);
	const limit = clamp(asNumber(node.props.limit, 20), 1, 100);

	const notes = collectNotes(ctx.app, source === "tag");

	// Worked out once per note rather than inside the comparator: reading
	// frontmatter is a cache lookup each time, and a sort calls it many times.
	// and all of it is skipped when no date property is named, since the order
	// then comes from each file's own timestamp.
	const useDateProp = dateProp.trim() !== "";
	const whens = new Map<string, When>();
	if (useDateProp) {
		for (const note of notes) whens.set(note.path, whenOf(ctx.app, note, dateProp));
	}

	const listed = timelineOrder(notes, { source, target, limit }, (note) =>
		useDateProp ? (whens.get(note.path)?.time ?? null) : null,
	);

	const open = (note: ListedNote) => {
		if (!ctx.interactive) return;
		void ctx.app.workspace.openLinkText(note.path, "", true);
	};

	return (
		<div className="panel-node panel-timeline">
			{title ? <div className="panel-timeline__title">{title}</div> : null}

			{listed.length === 0 ? (
				<div className="panel-timeline__empty">
					{target
						? t(`「${target}」里还没有笔记`, `No notes in "${target}" yet`)
						: t("还没有可以排进时间轴的笔记", "No notes to put on the timeline yet")}
				</div>
			) : (
				<ol className="panel-timeline__list">
					{listed.map((note) => (
						<li className="panel-timeline__item" key={note.path}>
							<span className="panel-timeline__dot" aria-hidden="true" />
							<time className="panel-timeline__date">
								{whens.get(note.path)?.label ?? moment(note.mtime).format("YYYY-MM-DD")}
							</time>
							<button
								type="button"
								className={`panel-timeline__link${ctx.interactive ? " is-clickable" : ""}`}
								title={note.path}
								onClick={() => open(note)}
							>
								{note.basename}
							</button>
						</li>
					))}
				</ol>
			)}
		</div>
	);
}

/**
 * The date a note sorts and reads as.
 *
 * The shapes the property may take live in `parseDayKey`, not here, so a
 * timeline and any future day-keyed widget agree on what counts as a date. A
 * property that is something else entirely falls back to the file's own
 * timestamp rather than dropping the note out of the list.
 */
function whenOf(app: RenderContextValue["app"], note: ListedNote, key: string): When {
	const file = fileOf(app, note.path);
	const raw = file ? frontmatterString(app, file, key) : "";
	const day = parseDayKey(raw);
	if (day) return { time: day.getTime(), label: moment(day).format("YYYY-MM-DD") };
	return { time: note.mtime, label: moment(note.mtime).format("YYYY-MM-DD") };
}
