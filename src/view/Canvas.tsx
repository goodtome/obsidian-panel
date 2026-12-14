import type { MouseEvent, ReactNode } from "react";

import type { PanelNode } from "../format/schema.ts";
import { NodeFrame } from "../editor/NodeFrame.tsx";
import { t } from "../i18n.ts";
import { rendererFor } from "../nodes/index.tsx";
import { useRenderContext } from "./RenderContext.ts";

export function Canvas() {
	const ctx = useRenderContext();

	// Clicking the padding around the panel means "nothing is selected".
	const onBackgroundClick = (event: MouseEvent<HTMLDivElement>) => {
		if (event.target === event.currentTarget) ctx.select(null);
	};

	return (
		// Focusable so that clicking a node leaves the keyboard inside the panel:
		// the undo shortcut is bound to the view's own element, which can only
		// hear keys pressed while focus is in here. `-1` keeps it out of the tab
		// order, and a mouse click on it draws no focus ring.
		<div className="panel-canvas" tabIndex={-1} onClick={onBackgroundClick}>
			{ctx.render(ctx.file.root)}
		</div>
	);
}

/**
 * Dispatch one node to its renderer, wrapped in the frame that handles
 * selection, the hover toolbar and drag and drop.
 *
 * An unknown type is a placeholder rather than an exception: a `.panel` written
 * by a newer build of the plugin still opens, minus the parts this build cannot
 * draw yet.
 */
export function renderNode(node: PanelNode): ReactNode {
	const Renderer = rendererFor(node.type);
	return (
		<NodeFrame key={node.id} node={node}>
			{Renderer ? <Renderer node={node} /> : <UnknownNode node={node} />}
		</NodeFrame>
	);
}

function UnknownNode({ node }: { node: PanelNode }) {
	return (
		<div className="panel-unknown">
			<div className="panel-unknown__title">
				{t("未知组件：", "Unknown component: ")}
				{node.type}
			</div>
			<div className="panel-unknown__hint">
				{t(
					"当前版本的 Panel 不认识这个类型，内容仍保留在文件里。",
					"This version of Panel does not recognize this type yet. Its content is kept in the file.",
				)}
			</div>
		</div>
	);
}
