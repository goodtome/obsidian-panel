import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { daysBetween, parseBoundary, startOfDay } from "../model/dates.ts";
import { asBoolean, asString } from "../model/props.ts";
import { resolveAsset } from "./shared.ts";
import { useToday } from "./useNow.ts";
import { useRenderContext } from "../view/RenderContext.ts";

/**
 * Who the vault belongs to: an avatar, a name, and how long it has been going.
 *
 * The day count is inclusive of today. "已记录 1 天" on the first day reads as
 * true, where "已记录 0 天" reads as broken.
 */
export function ProfileNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const avatar = resolveAsset(ctx.app, asString(node.props.avatar));
	const name = asString(node.props.name).trim();
	const description = asString(node.props.description).trim();
	const since = parseBoundary(asString(node.props.since));
	const showDays = asBoolean(node.props.showDays, true);
	const fallbackLabel = t("已记录", "Recorded");
	const daysLabel = asString(node.props.daysLabel, fallbackLabel) || fallbackLabel;

	// A day count only moves at midnight, so this asks for the day rather than
	// for the time of day: a fresh `Date` every minute would re-render a name and
	// a number that cannot have changed.
	const today = useToday();
	const days = since ? daysBetween(startOfDay(since), startOfDay(today)) + 1 : 0;

	return (
		<div className="panel-node panel-profile">
			{avatar ? (
				<img className="panel-profile__avatar" src={avatar} alt="" />
			) : (
				<div className="panel-profile__avatar is-empty" aria-hidden="true" />
			)}
			<div className="panel-profile__text">
				{name ? <div className="panel-profile__name">{name}</div> : null}
				{description ? <div className="panel-profile__description">{description}</div> : null}
				{showDays && days > 0 ? (
					<div className="panel-profile__days">
						{t(`${daysLabel} ${days} 天`, `${daysLabel} ${days} days`)}
					</div>
				) : null}
			</div>
		</div>
	);
}
