import { useState } from "react";

import type { PanelNode } from "../format/schema.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { DEFAULT_ROW_GAP } from "../model/layout.ts";
import { getSpec, selectProp } from "../model/registry.ts";
import { asBoolean, asNumber, asString } from "../model/props.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { t, tr } from "../i18n.ts";

/**
 * The only container type.
 *
 * Keeping one container keeps one nesting rule: a panel is a tree of stacks
 * with leaves hanging off it. The three layouts cover what a dashboard needs.
 * a column of cards, a row of them, and a set of tabs.
 */
export function StackNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const layout = selectProp(node.type, "layout", node.props);
	const gap = asNumber(node.props.gap, DEFAULT_ROW_GAP);
	const title = asString(node.props.title);
	const asCard = asBoolean(node.props.card);
	const items = node.children ?? [];

	return (
		<div className={asCard ? "panel-node panel-box" : "panel-node"}>
			{title.trim() ? <div className="panel-stack__title">{title}</div> : null}
			{layout === "tab" ? (
				<Tabbed items={items} />
			) : (
				<div className={`panel-stack panel-stack--${layout}`} style={{ gap: `${gap}px` }}>
					{items.map((child) => ctx.render(child))}
				</div>
			)}
			{items.length === 0 ? <div className="panel-empty">{t("空容器", "Empty container")}</div> : null}
		</div>
	);
}

function Tabbed({ items }: { items: PanelNode[] }) {
	const ctx = useRenderContext();
	const [requested, setRequested] = useState(0);

	// Nothing to switch between: an empty tab strip above the "空容器"
	// placeholder is just noise. After the hooks, so the call order is stable.
	if (items.length === 0) return null;

	// Children can be deleted or reordered while a tab is open, so the stored
	// index is a request, not a fact.
	const active = Math.min(requested, items.length - 1);
	const current = items[active];

	// Switching tabs is looking, not editing. In edit mode a click selects the
	// container instead. Otherwise aiming at a tab would change what it shows.
	const show = (index: number) => {
		if (ctx.interactive) setRequested(index);
	};

	return (
		<div className="panel-node">
			<div className="panel-tabs" role="tablist">
				{items.map((child, index) => (
					<button
						key={child.id}
						type="button"
						role="tab"
						aria-selected={index === active}
						className={`panel-tab${index === active ? " is-active" : ""}`}
						onClick={() => show(index)}
					>
						{tabLabel(child, index)}
					</button>
				))}
			</div>
			{current ? <div className="panel-tabpanel">{ctx.render(current)}</div> : null}
		</div>
	);
}

/** A tab needs a name; the node's own title is the honest one, else the type. */
function tabLabel(child: PanelNode, index: number): string {
	const title = child.props.title;
	if (typeof title === "string" && title.trim()) return title;
	const label = getSpec(child.type)?.label;
	return `${label ? tr(label) : child.type} ${index + 1}`;
}
