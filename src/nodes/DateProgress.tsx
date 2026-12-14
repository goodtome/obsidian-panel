import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import {
	daysBetween,
	parseBoundary,
	progressBetween,
	startOfDay,
	yearRange,
} from "../model/dates.ts";
import { asBoolean, asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useNow } from "./useNow.ts";

const RING_RADIUS = 42;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Progress through a date range.
 *
 * An unset boundary falls back to the current year, so the common case, "how
 * much of this year is gone", needs no configuration at all.
 */
export function DateProgressNode({ node }: NodeRenderProps) {
	const now = useNow(60_000);
	const today = startOfDay(now);
	const fallback = yearRange(now);

	const start = parseBoundary(asString(node.props.start)) ?? fallback.start;
	const end = parseBoundary(asString(node.props.end)) ?? fallback.end;

	const ratio = progressBetween(start, end, now);
	const percent = Math.round(ratio * 1000) / 10;
	const remaining = daysBetween(today, end);

	const uiType = selectProp(node.type, "uiType", node.props);
	const showPercent = asBoolean(node.props.showPercent, true);
	const showRemaining = asBoolean(node.props.showRemaining, true);
	const title = asString(node.props.title);

	return (
		<div className="panel-node panel-progress">
			{title.trim() ? <div className="panel-progress__title">{title}</div> : null}

			{uiType === "ring" ? (
				<div className="panel-progress__ring">
					<svg viewBox="0 0 100 100" width="132" height="132" role="img" aria-label={`${percent}%`}>
						<circle cx="50" cy="50" r={RING_RADIUS} className="panel-progress__track" />
						<circle
							cx="50"
							cy="50"
							r={RING_RADIUS}
							className="panel-progress__fill"
							strokeDasharray={`${ratio * RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
							transform="rotate(-90 50 50)"
						/>
					</svg>
					{showPercent ? <div className="panel-progress__ringLabel">{percent}%</div> : null}
				</div>
			) : (
				<>
					{showPercent ? <div className="panel-progress__percent">{percent}%</div> : null}
					<div className="panel-progress__bar">
						<div className="panel-progress__fillBar" style={{ width: `${ratio * 100}%` }} />
					</div>
				</>
			)}

			{showRemaining ? (
				<div className="panel-progress__remaining">
					{remaining >= 0
						? t(`还剩 ${remaining} 天`, `${remaining} day(s) left`)
						: t(`已过去 ${Math.abs(remaining)} 天`, `${Math.abs(remaining)} day(s) passed`)}
				</div>
			) : null}
		</div>
	);
}
