import { useState } from "react";
import type { KeyboardEvent } from "react";

import type { NodeRenderProps } from "./manifest.ts";
import { asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { resolveAsset, useLinkRunner } from "./shared.ts";
import { Icon } from "../view/Icon.tsx";
import { useRenderContext } from "../view/RenderContext.ts";

export function CardNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	const props = node.props;

	const title = asString(props.title);
	const description = asString(props.description);
	const icon = asString(props.icon).trim();
	const cover = resolveAsset(ctx.app, asString(props.cover));
	const fit = selectProp(node.type, "coverFit", props);
	const position = selectProp(node.type, "coverPosition", props);
	const onClick = useLinkRunner(props);

	// A path that does not resolve would otherwise show a broken-image icon,
	// which reads as "the plugin is broken" rather than "this file is missing".
	// Remembering *which* src failed rather than a bare flag means fixing the
	// typo brings the cover straight back, with no effect to reset it.
	const [brokenCover, setBrokenCover] = useState("");
	const showCover = cover !== "" && cover !== brokenCover;

	const onKeyDown = onClick
		? (event: KeyboardEvent<HTMLDivElement>) => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					onClick();
				}
			}
		: undefined;

	return (
		<div
			className={`panel-node panel-card panel-card--${position}${onClick ? " is-clickable" : ""}`}
			role={onClick ? "link" : undefined}
			tabIndex={onClick ? 0 : undefined}
			onClick={onClick ?? undefined}
			onKeyDown={onKeyDown}
		>
			{showCover && position === "background" ? (
				<div className="panel-card__background" style={{ backgroundImage: `url("${cover}")` }} />
			) : null}

			{showCover && position !== "background" ? (
				<div className="panel-card__cover">
					<img
						src={cover}
						alt=""
						style={{ objectFit: fit === "contain" ? "contain" : "cover" }}
						onError={() => setBrokenCover(cover)}
					/>
				</div>
			) : null}

			<div className="panel-card__body">
				{icon || title.trim() ? (
					<div className="panel-card__heading">
						{icon ? <Icon name={icon} /> : null}
						{title.trim() ? <div className="panel-card__title">{title}</div> : null}
					</div>
				) : null}
				{description.trim() ? <div className="panel-card__description">{description}</div> : null}
			</div>
		</div>
	);
}
