import type { ReactNode } from "react";

import type { PanelNode } from "../format/schema.ts";

export interface NodeRenderProps {
	node: PanelNode;
}

export type NodeRenderer = (props: NodeRenderProps) => ReactNode;

/**
 * Component types that have a renderer.
 *
 * Kept as plain data so the two things that must agree about it can both be
 * checked: `index.tsx` against this list at compile time, and the test suite
 * against the spec registry.
 */
export const IMPLEMENTED_TYPES = [
	"stack",
	"markdown",
	"card",
	"clock",
	"time",
	"dateProgress",
	"count",
	"button",
	"hero",
	"profile",
	"chart",
	"calendar",
	"countdown",
	"quote",
	"notes",
	"timeline",
	"attachments",
	"reference",
	"checkin",
	"form",
	"heatmap",
	"todo",
] as const;

export type ImplementedType = (typeof IMPLEMENTED_TYPES)[number];
