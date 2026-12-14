import { useState } from "react";
import type { CSSProperties, DragEvent, MouseEvent, ReactNode } from "react";

import type { PanelNode } from "../format/schema.ts";
import { appearanceOf } from "../model/appearance.ts";
import { t } from "../i18n.ts";
import { isRow, rowBasis } from "../model/layout.ts";
import { getSpec } from "../model/registry.ts";
import { findParent, isDescendant } from "../model/tree.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { AddNodePicker } from "./AddNodePicker.tsx";
import { IconButton } from "../view/Icon.tsx";
import {
	addChild,
	duplicateNodeAction,
	moveSiblingAction,
	moveToAction,
	removeNodeAction,
} from "./actions.ts";

const DRAG_TYPE = "application/x-panel-node";

/**
 * The node being dragged.
 *
 * `dragover` is not allowed to read `dataTransfer`, so the drop target has to
 * learn what is in flight some other way. A module-level variable is honest
 * here: there is only ever one drag at a time, in the whole application.
 */
let draggingId: string | null = null;

type DropTarget = { kind: "sibling"; side: "before" | "after" } | { kind: "inside" } | null;

/**
 * The box around every node: selection, the hover toolbar, and drag and drop.
 *
 * Rendered in both modes so the tree's DOM shape never changes when you toggle
 * edit mode, only what the frame does.
 */
export function NodeFrame({ node, children }: { node: PanelNode; children: ReactNode }) {
	const ctx = useRenderContext();
	const [picking, setPicking] = useState(false);
	const [drop, setDrop] = useState<DropTarget>(null);

	const parent = findParent(ctx.file.root, node.id);
	// The frame is the flex item in a row, not the node inside it, so the share
	// has to be set here rather than by the node's own renderer.
	//
	// Handed over as a custom property rather than as `flex`: the stylesheet
	// owns whether a row child may grow (it may not on a wide panel, it must on
	// a phone), and an inline `flex` would outrank every rule that says so.
	const basis = rowBasis(parent, node.props);
	// The look the inspector gave this node. It lands on the frame rather than on
	// the node, which is what lets one set of controls serve every type. See
	// model/appearance.ts.
	const look = appearanceOf(node.props);
	// Custom properties only, hence the cast: React's CSSProperties has no index
	// signature for them.
	const frameStyle = {
		...(basis ? { "--panel-basis": basis } : null),
		...(look.titleAlign === "auto" ? null : { "--panel-title-align": look.titleAlign }),
		...(look.maxHeight > 0 ? { "--panel-max-height": `${look.maxHeight}px` } : null),
	} as CSSProperties;
	const lookClass = [
		look.border === "on" ? "panel-frame--border" : "",
		look.border === "off" ? "panel-frame--borderless" : "",
		look.shadow ? "panel-frame--shadow" : "",
		look.maxHeight > 0 ? "panel-frame--scroll" : "",
	]
		.filter(Boolean)
		.join(" ");
	// Which way this node's siblings run, so the drop indicator can be drawn on
	// the right edge. From the same reader as the layout itself, so a typo'd
	// `layout` cannot draw a vertical list with horizontal drop indicators.
	const horizontalParent = isRow(parent);

	if (!ctx.editable) {
		return (
			<div className={`panel-frame ${lookClass}`.trim()} style={frameStyle}>
				{children}
			</div>
		);
	}

	const spec = getSpec(node.type);
	const siblings = parent?.children ?? [];
	const index = siblings.findIndex((child) => child.id === node.id);
	const selected = ctx.selectedId === node.id;
	const isRoot = parent === null;
	const isEmptyContainer = (spec?.container ?? false) && (node.children ?? []).length === 0;

	/** A drag may not land on itself, nor anywhere inside its own subtree. */
	const canDrop = (): string | null => {
		if (!draggingId || draggingId === node.id) return null;
		if (isDescendant(ctx.file.root, draggingId, node.id)) return null;
		return draggingId;
	};

	const onDragStart = (event: DragEvent<HTMLDivElement>) => {
		draggingId = node.id;
		event.dataTransfer.effectAllowed = "move";
		event.dataTransfer.setData(DRAG_TYPE, node.id);
		event.stopPropagation();
	};

	const onDragEnd = () => {
		draggingId = null;
		setDrop(null);
	};

	/**
	 * Where a drop at this pointer position would land.
	 *
	 * Computed from the event rather than read back from `drop` state, so the
	 * drop itself never depends on React having flushed the preceding
	 * `dragover`. State is only what draws the indicator.
	 */
	const dropTargetFor = (event: DragEvent<HTMLDivElement>): DropTarget => {
		if (isEmptyContainer && !parent) return { kind: "inside" };
		if (!parent) return null;

		// Which half of this node the pointer is in decides before or after.
		// The axis comes from the parent's layout, not this node's shape: a
		// wide, short card in a list still drops vertically.
		const rect = event.currentTarget.getBoundingClientRect();
		const ratio = horizontalParent
			? (event.clientX - rect.left) / rect.width
			: (event.clientY - rect.top) / rect.height;
		return { kind: "sibling", side: ratio < 0.5 ? "before" : "after" };
	};

	const onDragOver = (event: DragEvent<HTMLDivElement>) => {
		if (!canDrop()) return;
		const target = dropTargetFor(event);
		if (!target) return;

		event.preventDefault();
		event.stopPropagation();
		event.dataTransfer.dropEffect = "move";
		setDrop(target);
	};

	const onDrop = (event: DragEvent<HTMLDivElement>) => {
		const id = canDrop();
		const target = id ? dropTargetFor(event) : null;
		if (!id || !target) return;

		event.preventDefault();
		event.stopPropagation();

		if (target.kind === "inside") {
			moveToAction(ctx, id, node.id, 0);
		} else if (parent) {
			moveToAction(ctx, id, parent.id, index + (target.side === "after" ? 1 : 0));
		}

		draggingId = null;
		setDrop(null);
	};

	const onClick = (event: MouseEvent<HTMLDivElement>) => {
		event.stopPropagation();
		ctx.select(node.id);
	};

	const className = [
		"panel-frame",
		lookClass,
		"is-editable",
		selected ? "is-selected" : "",
		drop?.kind === "sibling" ? `is-drop-${drop.side}` : "",
		drop?.kind === "inside" ? "is-drop-inside" : "",
	]
		.filter(Boolean)
		.join(" ");

	return (
		<div
			className={className}
			data-panel-id={node.id}
			data-drop-axis={horizontalParent ? "horizontal" : "vertical"}
			style={frameStyle}
			// Dragging the whole frame is what makes arranging feel direct; the
			// cost is that text inside a node cannot be selected while editing,
			// which is what the inspector is for.
			draggable
			onClick={onClick}
			onDragStart={onDragStart}
			onDragEnd={onDragEnd}
			onDragOver={onDragOver}
			onDragLeave={() => setDrop(null)}
			onDrop={onDrop}
		>
			{/* Without this, every toolbar click would bubble to the frame and
			    re-select the node the action just moved away from. */}
			<div className="panel-frame__toolbar" onClick={(event) => event.stopPropagation()}>
				{spec?.container ? (
					<IconButton
						icon="plus"
						label={t("添加子组件", "Add child")}
						onClick={() => setPicking((open) => !open)}
					/>
				) : null}
				<IconButton
					icon="copy"
					label={t("复制", "Duplicate")}
					onClick={() => duplicateNodeAction(ctx, node.id)}
				/>
				<IconButton
					icon="arrow-up"
					label={t("上移", "Move up")}
					disabled={isRoot || index <= 0}
					onClick={() => moveSiblingAction(ctx, node.id, -1)}
				/>
				<IconButton
					icon="arrow-down"
					label={t("下移", "Move down")}
					disabled={isRoot || index < 0 || index >= siblings.length - 1}
					onClick={() => moveSiblingAction(ctx, node.id, 1)}
				/>
				<IconButton
					icon="trash-2"
					label={t("删除", "Delete")}
					disabled={isRoot}
					onClick={() => removeNodeAction(ctx, node.id)}
				/>
			</div>

			{picking ? (
				<AddNodePicker
					onClose={() => setPicking(false)}
					onPick={(type) => {
						addChild(ctx, node.id, type);
						setPicking(false);
					}}
				/>
			) : null}

			{children}
		</div>
	);
}

