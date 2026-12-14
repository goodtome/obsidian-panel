/**
 * How much room a node takes in a horizontal parent.
 *
 * The weight belongs to the *parent's* layout rather than to any one component
 * type: a card and a chart both need it, and neither needs it in a vertical
 * stack. So no spec declares it. `Inspector.tsx` adds the field when the
 * selected node's parent is a row, which is the only time it means anything.
 * Putting it in every spec instead would show an inert control on every node in
 * every list, and "the setting does nothing" is exactly the kind of quiet wrong
 * this codebase keeps out of the inspector.
 *
 * Kept pure and out of the renderer so the awkward cases, a weight on a child
 * of a *vertical* stack, a weight from a hand-edited file that is not a number,
 * a weight past the slider's range, are covered by tests rather than found on
 * a dashboard.
 */

import type { NodeProps, PanelNode } from "../format/schema.ts";
import type { SliderField } from "./fields.ts";
import { asNumber, clamp } from "./props.ts";
import { selectProp } from "./registry.ts";

export const MIN_SHARES = 1;
export const MAX_SHARES = 4;

/** The gap a stack draws between its children when `gap` is unset. */
export const DEFAULT_ROW_GAP = 12;

/** Added to the inspector by hand, not by a spec: see the note at the top. */
export const WIDTH_FIELD: SliderField = {
	type: "slider",
	key: "width",
	label: "宽度份数",
	min: MIN_SHARES,
	max: MAX_SHARES,
	step: 1,
	hint: "在这一排里占几份（默认 1）；父容器改成纵向堆叠就没有效果",
};

/** How many shares of its parent's row this node asks for. */
export function sharesOf(props: NodeProps): number {
	return clamp(asNumber(props.width, MIN_SHARES), MIN_SHARES, MAX_SHARES);
}

/**
 * Whether `parent` lays its children out in a row.
 *
 * Read through `selectProp`, so a layout typo'd in a hand-edited file answers
 * the same here as it draws: a stack that falls back to a vertical list must
 * not still spread its children along a row, nor draw its drop indicators on
 * the wrong axis.
 */
export function isRow(parent: PanelNode | null): boolean {
	if (!parent) return false;
	return selectProp(parent.type, "layout", parent.props) === "column";
}

/**
 * The flex basis this node's frame should carry, its slice of the row, or
 * `undefined` when the parent does not lay its children out in a row.
 *
 * The slice is the row's width less its gaps, divided by the shares on offer.
 * The stylesheet turns it into `flex: 1 1 <basis>` with a `max-width` of half
 * again as much: a child fills the line it lands on, and no more. Unbounded
 * growth is what broke a narrow panel. Six cards that fitted five to a line
 * left the sixth alone on a line of its own, and `flex-grow` stretched it into
 * a full-width banner with a cover to match. A bounded slice keeps a wrapped
 * card about the size of the five above it, which is what a row is meant to
 * look like.
 *
 * Only the basis is handed over, not the whole shorthand, because how far a
 * child may grow depends on the width of the panel: on a phone one child per
 * line should fill it. The stylesheet can say that; an inline `flex` could not
 * be overridden.
 *
 * The hundredth of a pixel shaved off keeps rounded slices from adding up to a
 * fraction over the line, which would wrap the last one for no reason.
 */
export function rowBasis(parent: PanelNode | null, props: NodeProps): string | undefined {
	if (!parent || !isRow(parent)) return undefined;
	const children = parent.children ?? [];
	if (children.length === 0) return undefined;
	const gap = asNumber(parent.props.gap, DEFAULT_ROW_GAP);
	const total = children.reduce((sum, child) => sum + sharesOf(child.props), 0);
	const share = sharesOf(props);
	const free = `100% - ${gap * (children.length - 1)}px`;
	return `calc((${free}) / ${total} * ${share} - 0.02px)`;
}
