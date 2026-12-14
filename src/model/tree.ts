/**
 * Immutable tree operations.
 *
 * Every function returns a new tree and reuses the untouched branches, so React
 * can compare by reference. Nothing here imports React or `obsidian`, which is
 * what lets `node --test` exercise the editor's whole mutation surface directly.
 */

import type { NodeId, NodeProps, PanelNode } from "../format/schema.ts";

/** Depth-first visit, root first. `fn` must not mutate the tree. */
export function walk(
	node: PanelNode,
	fn: (node: PanelNode, parent: PanelNode | null) => void,
	parent: PanelNode | null = null,
): void {
	fn(node, parent);
	for (const child of node.children ?? []) walk(child, fn, node);
}

export function findNode(root: PanelNode, id: NodeId): PanelNode | null {
	let found: PanelNode | null = null;
	walk(root, (node) => {
		if (found === null && node.id === id) found = node;
	});
	return found;
}

export function findParent(root: PanelNode, id: NodeId): PanelNode | null {
	let found: PanelNode | null = null;
	walk(root, (node, parent) => {
		if (found === null && node.id === id) found = parent;
	});
	return found;
}

export function isDescendant(root: PanelNode, ancestorId: NodeId, id: NodeId): boolean {
	const ancestor = findNode(root, ancestorId);
	if (!ancestor || ancestor.id === id) return false;
	let found = false;
	walk(ancestor, (node) => {
		if (node.id === id) found = true;
	});
	return found;
}

/**
 * Ids are short and readable (`n1`, `n2`, …) so a `.panel` stays legible by
 * hand. Allocation always scans the current tree, so a hand-written id can
 * never be shadowed by a generated one.
 */
export function nextNodeId(root: PanelNode): NodeId {
	let max = 0;
	walk(root, (node) => {
		const match = /^n(\d+)$/.exec(node.id);
		if (match) max = Math.max(max, Number(match[1]));
	});
	return `n${max + 1}`;
}

/** Rebuild only the branch leading to `id`; returns the same reference if absent. */
function replaceNode(
	node: PanelNode,
	id: NodeId,
	fn: (node: PanelNode) => PanelNode,
): PanelNode {
	if (node.id === id) return fn(node);
	const children = node.children;
	if (!children?.length) return node;

	let changed = false;
	const next = children.map((child) => {
		const rebuilt = replaceNode(child, id, fn);
		if (rebuilt !== child) changed = true;
		return rebuilt;
	});
	return changed ? { ...node, children: next } : node;
}

/** Shallow-merges `patch` into the node's props, the common editor operation. */
export function updateProps(root: PanelNode, id: NodeId, patch: NodeProps): PanelNode {
	return replaceNode(root, id, (node) => ({ ...node, props: { ...node.props, ...patch } }));
}

export function insertChild(
	root: PanelNode,
	parentId: NodeId,
	child: PanelNode,
	index?: number,
): PanelNode {
	return replaceNode(root, parentId, (node) => {
		const children = [...(node.children ?? [])];
		const at = index === undefined ? children.length : clamp(index, 0, children.length);
		children.splice(at, 0, child);
		return { ...node, children };
	});
}

function removeFrom(node: PanelNode, id: NodeId): PanelNode | null {
	if (node.id === id) return null;
	if (!node.children?.length) return node;

	let changed = false;
	const next: PanelNode[] = [];
	for (const child of node.children) {
		const rebuilt = removeFrom(child, id);
		if (rebuilt === null) {
			changed = true;
			continue;
		}
		if (rebuilt !== child) changed = true;
		next.push(rebuilt);
	}
	return changed ? { ...node, children: next } : node;
}

/** Removing the root is a no-op. A panel always has exactly one root. */
export function removeNode(root: PanelNode, id: NodeId): PanelNode {
	if (root.id === id) return root;
	return removeFrom(root, id) ?? root;
}

/** Move a node up (`-1`) or down (`+1`) among its siblings. */
export function moveWithinParent(root: PanelNode, id: NodeId, delta: number): PanelNode {
	const parent = findParent(root, id);
	if (!parent) return root;

	const children = parent.children ?? [];
	const from = children.findIndex((child) => child.id === id);
	const to = from + delta;
	if (from < 0 || to < 0 || to >= children.length) return root;

	return replaceNode(root, parent.id, (node) => {
		const next = [...(node.children ?? [])];
		const [moved] = next.splice(from, 1);
		next.splice(to, 0, moved);
		return { ...node, children: next };
	});
}

/**
 * Reparent/reorder, for drag and drop. `index` is a position among the target
 * parent's children *as they look before the move*.
 *
 * Refuses moves that would detach the root or drop a node inside its own
 * subtree, the two ways a drag can corrupt the tree.
 */
export function moveNode(
	root: PanelNode,
	id: NodeId,
	targetParentId: NodeId,
	index: number,
): PanelNode {
	if (id === root.id) return root;
	if (id === targetParentId || isDescendant(root, id, targetParentId)) return root;

	const node = findNode(root, id);
	const from = findParent(root, id);
	if (!node || !from) return root;

	// Removing the node first shifts every later sibling down by one, so an
	// index that pointed past the node's old slot must follow it.
	const fromIndex = (from.children ?? []).findIndex((child) => child.id === id);
	const adjusted =
		from.id === targetParentId && fromIndex >= 0 && fromIndex < index ? index - 1 : index;

	return insertChild(removeNode(root, id), targetParentId, node, adjusted);
}

/**
 * Deep-copy a node and its subtree with fresh ids, inserted right after the
 * original. Returns `null` for the root, which cannot be duplicated.
 */
export function duplicateNode(
	root: PanelNode,
	id: NodeId,
): { root: PanelNode; newId: NodeId } | null {
	const node = findNode(root, id);
	const parent = findParent(root, id);
	if (!node || !parent) return null;

	let counter = Number(nextNodeId(root).slice(1));
	const clone = (source: PanelNode): PanelNode => ({
		id: `n${counter++}`,
		type: source.type,
		props: structuredClone(source.props),
		...(source.children ? { children: source.children.map((child) => clone(child)) } : {}),
	});

	const copy = clone(node);
	const index = (parent.children ?? []).findIndex((child) => child.id === id) + 1;
	return { root: insertChild(root, parent.id, copy, index), newId: copy.id };
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}
