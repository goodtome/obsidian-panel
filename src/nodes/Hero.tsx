import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { moment } from "./moment.ts";
import { lunarDate } from "../model/lunar.ts";
import { asBoolean, asNumber, asString } from "../model/props.ts";
import { resolveAsset } from "./shared.ts";
import { useNow } from "./useNow.ts";
import { useRenderContext } from "../view/RenderContext.ts";

/**
 * A banner: a background image with the time and date over it.
 *
 * The dark wash is not decoration. Without it, white text is unreadable on a
 * light cover, and which covers are light is not something the plugin can know.
 * so the wash is drawn even when the background is missing entirely, which also
 * gives an unset banner something to sit on.
 */
export function HeroNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const background = resolveAsset(ctx.app, asString(node.props.background));
	const title = asString(node.props.title).trim();
	const subtitle = asString(node.props.subtitle).trim();
	const showTime = asBoolean(node.props.showTime, true);
	const showDate = asBoolean(node.props.showDate, true);
	const showLunar = asBoolean(node.props.showLunar, false);
	const height = asNumber(node.props.height, 200);
	const dim = Math.min(Math.max(asNumber(node.props.dim, 34), 0), 90);

	const now = useNow(1000);
	const current = moment(now);
	const lunar = showLunar ? lunarDate(now) : "";

	return (
		<div
			className="panel-node panel-hero"
			style={{
				minHeight: `${height}px`,
				backgroundImage: background ? `url("${background}")` : undefined,
			}}
		>
			<div
				className="panel-hero__dim"
				style={{ background: `rgba(6, 12, 26, ${dim / 100})` }}
			/>
			<div className="panel-hero__body">
				{title ? <div className="panel-hero__title">{title}</div> : null}
				{showTime ? (
					<div className="panel-hero__clock">
						{current.format(asString(node.props.timeFormat, "HH:mm"))}
					</div>
				) : null}
				{showDate ? (
					<div className="panel-hero__date">
						{current.format(
						asString(node.props.dateFormat, t("YYYY年M月D日 dddd", "dddd, MMMM D, YYYY")),
					)}
					</div>
				) : null}
				{lunar ? <div className="panel-hero__lunar">{t("农历", "Lunar")} {lunar}</div> : null}
				{subtitle ? <div className="panel-hero__subtitle">{subtitle}</div> : null}
			</div>
		</div>
	);
}
