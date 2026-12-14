import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { moment } from "./moment.ts";
import { resolveAsset } from "./shared.ts";
import { lunarDate } from "../model/lunar.ts";
import { asBoolean, asNumber, asString } from "../model/props.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { useNow } from "./useNow.ts";

export function TimeNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	const format = asString(node.props.format, "HH:mm:ss") || "HH:mm:ss";
	const showDate = asBoolean(node.props.showDate, true);
	const dateFormat = asString(node.props.dateFormat, "YYYY-MM-DD dddd") || "YYYY-MM-DD dddd";
	const showLunar = asBoolean(node.props.showLunar, false);
	// The same two props the hero uses, and for the same reason: a picture behind
	// text needs a wash over it or the time is unreadable on half the images.
	const background = resolveAsset(ctx.app, asString(node.props.background));
	const dim = Math.min(Math.max(asNumber(node.props.dim, 40), 0), 90);

	const now = useNow(1000);
	const current = moment(now);
	const lunar = showLunar ? lunarDate(now) : "";

	return (
		<div
			className={`panel-node panel-time${background ? " has-background" : ""}`}
			style={background ? { backgroundImage: `url("${background}")` } : undefined}
		>
			{background ? (
				<div
					className="panel-time__dim"
					style={{ background: `rgba(6, 12, 26, ${dim / 100})` }}
				/>
			) : null}
			<div className="panel-time__body">
				<div className="panel-time__clock">{current.format(format)}</div>
				{showDate ? <div className="panel-time__date">{current.format(dateFormat)}</div> : null}
				{lunar ? <div className="panel-time__lunar">{t("农历", "Lunar")} {lunar}</div> : null}
			</div>
		</div>
	);
}
