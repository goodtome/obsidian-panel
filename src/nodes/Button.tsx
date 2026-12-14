import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { asBoolean, asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useLinkRunner } from "./shared.ts";
import { Icon } from "../view/Icon.tsx";

export function ButtonNode({ node }: NodeRenderProps) {
	const fallback = t("按钮", "Button");
	const text = asString(node.props.text, fallback) || fallback;
	const icon = asString(node.props.icon).trim();
	const variant = selectProp(node.type, "variant", node.props);
	const fullWidth = asBoolean(node.props.fullWidth);
	const onClick = useLinkRunner(node.props);

	return (
		<div className={`panel-node panel-button${fullWidth ? " is-full" : ""}`}>
			<button
				type="button"
				className={`panel-button__el is-${variant}${onClick ? "" : " is-inert"}`}
				aria-disabled={onClick === null}
				onClick={onClick ?? undefined}
			>
				{icon ? <Icon name={icon} /> : null}
				{text}
			</button>
		</div>
	);
}
