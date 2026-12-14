/**
 * The `.panel` file format.
 *
 * Design goals, in order:
 *
 *  1. Hand-editable. A nested tree with a `props` bag reads like the thing it
 *     renders, so a `.panel` stays fixable in a plain text editor.
 *  2. Diff-friendly. Nesting instead of a flat array of id references means
 *     moving a node shows up as a move, not as two unrelated line edits.
 *  3. Forward-compatible. An unknown `type` renders as a placeholder rather
 *     than failing the whole file, so a panel written by a newer build of the
 *     plugin still opens here.
 */

export const FORMAT_ID = "panel";

/**
 * The file extension panels are registered under.
 *
 * Here rather than beside the view because link resolution, which embeds one
 * panel inside another, and file creation both need it, and neither should
 * have to import the view to ask.
 */
export const PANEL_EXTENSION = "panel";

/** Bump when a change needs `migrate.ts` to rewrite existing files. */
export const FORMAT_VERSION = 1;

export type NodeId = string;

/** Per-type configuration. The shape is owned by that type's `ComponentSpec`. */
export type NodeProps = Record<string, unknown>;

export interface PanelNode {
	id: NodeId;
	type: string;
	props: NodeProps;
	/** Present only on container types; see `ComponentSpec.container`. */
	children?: PanelNode[];
}

export interface PanelFile {
	format: string;
	version: number;
	root: PanelNode;
}

export function newNode(id: NodeId, type: string, props: NodeProps = {}): PanelNode {
	return { id, type, props };
}

export function createPanelFile(root: PanelNode): PanelFile {
	return { format: FORMAT_ID, version: FORMAT_VERSION, root };
}

/**
 * Structural check used while parsing. Deliberately loose: an unknown `type` is
 * still a valid node, because the renderer has a placeholder for it.
 */
export function isNodeLike(value: unknown): value is PanelNode {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const candidate = value as Record<string, unknown>;
	return typeof candidate.type === "string" && candidate.type.length > 0;
}
