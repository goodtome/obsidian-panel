import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import type { PanelNode } from "../format/schema.ts";
import { countdownIntervalMs, readCountdown } from "../model/countdown.ts";
import { parseBoundary } from "../model/dates.ts";
import { asBoolean, asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useNow, useToday } from "./useNow.ts";

/**
 * Days to a deadline, or days since a start.
 *
 * Split into two components rather than one with a conditional timer: the day
 * reading only changes at midnight, so it takes `useToday` and re-renders once a
 * day; hours and minutes need a real tick. Calling one hook with a bigger
 * interval would leave the day widget re-rendering every minute to print the
 * same number.
 */
export function CountdownNode({ node }: NodeRenderProps) {
	const unit = selectProp(node.type, "unit", node.props);
	return unit === "day" ? <DayCountdown node={node} /> : <MinuteCountdown node={node} />;
}

function DayCountdown({ node }: NodeRenderProps) {
	return <Countdown node={node} now={useToday()} />;
}

function MinuteCountdown({ node }: NodeRenderProps) {
	const unit = selectProp(node.type, "unit", node.props);
	return <Countdown node={node} now={useNow(countdownIntervalMs(unit))} />;
}

function Countdown({ node, now }: { node: PanelNode; now: Date }) {
	const mode = selectProp(node.type, "mode", node.props);
	const unit = selectProp(node.type, "unit", node.props);
	const title = asString(node.props.title);
	const showTarget = asBoolean(node.props.showTarget, true);

	const target = parseBoundary(asString(node.props.target));
	if (!target) {
		return (
			<div className="panel-node panel-countdown">
				{title.trim() ? <div className="panel-countdown__title">{title}</div> : null}
				<div className="panel-countdown__empty">{t("填一个日期，例如 2026-12-31 18:00", "Enter a date, for example 2026-12-31 18:00")}</div>
			</div>
		);
	}

	const read = readCountdown(mode, unit, target, now);

	return (
		<div className={`panel-node panel-countdown${read.expired ? " is-expired" : ""}`}>
			{title.trim() ? <div className="panel-countdown__title">{title}</div> : null}
			<div className="panel-countdown__row">
				<span className="panel-countdown__caption">{read.caption}</span>
				<span className="panel-countdown__value">{read.value}</span>
				<span className="panel-countdown__unit">{read.unitLabel}</span>
			</div>
			{showTarget ? (
				<div className="panel-countdown__target">{formatTarget(target)}</div>
			) : null}
		</div>
	);
}

/**
 * The target as the field was meant: a date, plus the time when one was given.
 *
 * `toLocaleString` would print seconds for a date typed as `2026-12-31`, which
 * reads as a precision the user never asked for.
 */
function formatTarget(target: Date): string {
	const pad = (value: number) => String(value).padStart(2, "0");
	const day = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
	const midnight =
		target.getHours() === 0 && target.getMinutes() === 0 && target.getSeconds() === 0;
	return midnight ? day : `${day} ${pad(target.getHours())}:${pad(target.getMinutes())}`;
}
