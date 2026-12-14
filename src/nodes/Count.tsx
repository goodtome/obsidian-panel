import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { scopeNotes, withinRange } from "../model/chart.ts";
import type { ChartSource } from "../model/chart.ts";
import { endOfDay, parseBoundary } from "../model/dates.ts";
import { asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { collectNotes } from "./noteSource.ts";

/**
 * How many notes are in a folder, under a tag, or in the vault.
 *
 * The counting is not done here: it is `collectNotes` + `scopeNotes`, the same
 * two calls the list, the timeline and the chart make. That is what makes "48
 * notes under `x`" and "a list of the notes under `x`" agree by construction
 * rather than by two implementations happening to match. An empty target means
 * nothing in all of them, a sub-folder counts, a sub-tag counts.
 */
export function CountNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const source = selectProp(node.type, "source", node.props) as ChartSource;
	const target = asString(node.props.target).trim();
	const label = asString(node.props.label, t("篇笔记", "notes"));
	const title = asString(node.props.title);

	// The same range rule the chart follows: a date means the whole of that day,
	// so the end is pushed to its last instant rather than stopping at midnight.
	const since = parseBoundary(asString(node.props.since));
	const endOf = parseBoundary(asString(node.props.until));
	const until = endOf ? endOfDay(endOf) : null;

	// Tags are only read when they are what the count is about. The same rule
	// the list and the chart follow, for the same reason.
	const notes = collectNotes(ctx.app, source === "tag");
	const value = withinRange(scopeNotes(notes, source, target), since, until).length;

	return (
		<div className="panel-node panel-count">
			{title.trim() ? <div className="panel-count__title">{title}</div> : null}
			<div className="panel-count__value">{value}</div>
			{label.trim() ? <div className="panel-count__label">{label}</div> : null}
		</div>
	);
}
